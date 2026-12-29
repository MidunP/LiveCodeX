import * as Y from "yjs";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import Session from "../models/Session.js";
import SessionDocument from "../models/SessionDocument.js";
import { findProblem, SUPPORTED_LANGUAGES } from "../data/problems.js";
import { logger } from "../utils/logger.js";
import {
  CODE_BUFFER_LANGUAGES,
  getLanguageTextKey,
  MSG_AWARENESS,
  MSG_CONTROL,
  MSG_SYNC,
} from "./protocol.js";

const PERSIST_DEBOUNCE_MS = 1200;
const PERSIST_MAX_WAIT_MS = 5000;

/**
 * Encode a JSON control payload into a binary WebSocket frame.
 * @param {Record<string, unknown>} payload
 */
export function encodeControlMessage(payload) {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, MSG_CONTROL);
  encoding.writeVarString(encoder, JSON.stringify(payload));
  return encoding.toUint8Array(encoder);
}

export class CollaborationRoom {
  /**
   * @param {{ sessionId: string, onEmpty?: (sessionId: string) => void }} options
   */
  constructor({ sessionId, onEmpty }) {
    this.sessionId = sessionId;
    this.onEmpty = onEmpty || (() => {});
    this.doc = new Y.Doc();
    this.awareness = new awarenessProtocol.Awareness(this.doc);
    this.awareness.setLocalState(null);

    /** @type {Map<import("ws").WebSocket, { userId: string, clerkId: string, name: string, role: string, controlledIds: Set<number>, isAlive: boolean }>} */
    this.conns = new Map();

    this.readOnly = false;
    this.revision = 0;
    this.dirty = false;
    this.destroyed = false;
    this.lastCheckpointHash = "";

    /** @type {Promise<void> | null} */
    this.loadPromise = null;
    /** @type {Promise<void> | null} */
    this.persistPromise = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.persistTimer = null;
    /** @type {number | null} */
    this.firstDirtyAt = null;

    this._onDocUpdate = this._onDocUpdate.bind(this);
    this._onAwarenessUpdate = this._onAwarenessUpdate.bind(this);

    this.doc.on("update", this._onDocUpdate);
    this.awareness.on("update", this._onAwarenessUpdate);
  }

  /**
   * Coalesced single-initialization loader so simultaneous joins never race or overwrite starter code.
   */
  async ensureLoaded() {
    if (!this.loadPromise) {
      this.loadPromise = this._loadFromDatabase().catch((err) => {
        this.loadPromise = null;
        throw err;
      });
    }
    return this.loadPromise;
  }

  async _loadFromDatabase() {
    const [session, existingDoc] = await Promise.all([
      Session.findById(this.sessionId),
      SessionDocument.findOne({ sessionId: this.sessionId }),
    ]);

    if (!session) {
      throw new Error(`Session ${this.sessionId} not found`);
    }

    this.readOnly = session.status === "completed" || session.status === "expired";

    if (existingDoc?.yjsState && existingDoc.yjsState.length > 0) {
      Y.applyUpdate(this.doc, new Uint8Array(existingDoc.yjsState), "mongo-load");
      this.revision = existingDoc.revision || 1;

      // Reconcile if the host switched problems while this room was evicted from memory
      const docProblemId = String(this.doc.getMap("meta").get("activeProblemId") || "");
      if (session.problemId && docProblemId !== session.problemId) {
        const problem = findProblem(session.problemId);
        if (problem) {
          this.doc.transact(() => {
            const meta = this.doc.getMap("meta");
            meta.set("activeProblemId", problem.id);
            meta.set("problemTitle", problem.title);
            for (const lang of SUPPORTED_LANGUAGES) {
              const yText = this.doc.getText(getLanguageTextKey(lang));
              const starter = problem.starterCode?.[lang] || "";
              if (yText.length > 0) yText.delete(0, yText.length);
              if (starter) yText.insert(0, starter);
            }
          }, "server-problem-switch");
          await this.persistNow({ trigger: "problem_switch" });
        }
      }

      logger.debug("collab_room_loaded_from_db", {
        sessionId: this.sessionId,
        revision: this.revision,
      });
      return;
    }

    const meta = this.doc.getMap("meta");
    if (meta.get("initialized") !== true) {
      const problem = findProblem(session.problemId || session.problem);
      const defaultLanguage = session.language || "javascript";

      this.doc.transact(() => {
        meta.set("initialized", true);
        meta.set("activeLanguage", defaultLanguage);
        meta.set("activeProblemId", problem?.id || session.problemId || "");
        meta.set("problemTitle", problem?.title || session.problem || "");

        for (const lang of SUPPORTED_LANGUAGES) {
          const yText = this.doc.getText(getLanguageTextKey(lang));
          if (yText.length === 0 && problem?.starterCode?.[lang]) {
            yText.insert(0, problem.starterCode[lang]);
          }
        }

        if (session.sharedNotes) {
          const yNotes = this.doc.getText("sharedNotes");
          if (yNotes.length === 0) {
            yNotes.insert(0, session.sharedNotes);
          }
        }
      }, "seed-init");

      await this.persistNow();
    }
  }

  /**
   * Handle Y.Doc updates: broadcast to all other connected sockets and schedule MongoDB persistence.
   * @param {Uint8Array} update
   * @param {unknown} origin
   */
  _onDocUpdate(update, origin) {
    if (origin === "mongo-load") return;

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    const message = encoding.toUint8Array(encoder);

    for (const conn of this.conns.keys()) {
      if (conn !== origin) {
        this._send(conn, message);
      }
    }

    if (origin !== "seed-init") {
      this._schedulePersist();
    }
  }

  /**
   * Handle Awareness updates: track controlled client IDs and broadcast cursor/selection state.
   * @param {{ added: number[], updated: number[], removed: number[] }} changes
   * @param {unknown} origin
   */
  _onAwarenessUpdate({ added, updated, removed }, origin) {
    const changedClients = added.concat(updated, removed);
    if (origin && this.conns.has(/** @type {any} */ (origin))) {
      const meta = this.conns.get(/** @type {any} */ (origin));
      if (meta) {
        for (const id of added) meta.controlledIds.add(id);
        for (const id of removed) meta.controlledIds.delete(id);
      }
    }

    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_AWARENESS);
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(this.awareness, changedClients)
    );
    const message = encoding.toUint8Array(encoder);

    for (const conn of this.conns.keys()) {
      this._send(conn, message);
    }
  }

  /**
   * Attach an authenticated participant socket to this room and perform initial Yjs handshake.
   * @param {import("ws").WebSocket} conn
   * @param {{ userId: string, clerkId: string, name: string, role: string }} member
   */
  addConnection(conn, member) {
    this.conns.set(conn, {
      ...member,
      controlledIds: new Set(),
      isAlive: true,
    });

    // 1. Send initial Yjs SyncStep1 so client reconciles state
    const syncEncoder = encoding.createEncoder();
    encoding.writeVarUint(syncEncoder, MSG_SYNC);
    syncProtocol.writeSyncStep1(syncEncoder, this.doc);
    this._send(conn, encoding.toUint8Array(syncEncoder));

    // 2. Send current awareness states (existing remote cursors)
    const awarenessStates = this.awareness.getStates();
    if (awarenessStates.size > 0) {
      const awarenessEncoder = encoding.createEncoder();
      encoding.writeVarUint(awarenessEncoder, MSG_AWARENESS);
      encoding.writeVarUint8Array(
        awarenessEncoder,
        awarenessProtocol.encodeAwarenessUpdate(this.awareness, Array.from(awarenessStates.keys()))
      );
      this._send(conn, encoding.toUint8Array(awarenessEncoder));
    }

    // 3. Send room readiness control message
    const meta = this.doc.getMap("meta");
    this._send(
      conn,
      encodeControlMessage({
        type: "room:ready",
        sessionId: this.sessionId,
        role: member.role,
        readOnly: this.readOnly,
        activeLanguage: meta.get("activeLanguage") || "javascript",
        activeProblemId: meta.get("activeProblemId") || "",
      })
    );
  }

  /**
   * Process incoming binary message from a connected participant.
   * @param {import("ws").WebSocket} conn
   * @param {Uint8Array} rawMessage
   */
  handleMessage(conn, rawMessage) {
    try {
      const decoder = decoding.createDecoder(rawMessage);
      const messageType = decoding.readVarUint(decoder);

      if (messageType === MSG_SYNC) {
        const syncType = decoding.peekVarUint(decoder);
        // Reject document mutation frames when session is read-only (completed/expired)
        if (this.readOnly && (syncType === 1 || syncType === 2)) {
          this._send(
            conn,
            encodeControlMessage({
              type: "error",
              code: "SESSION_READ_ONLY",
              message: "This session has ended. The collaborative editor is now read-only.",
            })
          );
          return;
        }

        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_SYNC);
        syncProtocol.readSyncMessage(decoder, encoder, this.doc, conn);
        if (encoding.length(encoder) > 1) {
          this._send(conn, encoding.toUint8Array(encoder));
        }
      } else if (messageType === MSG_AWARENESS) {
        const update = decoding.readVarUint8Array(decoder);
        awarenessProtocol.applyAwarenessUpdate(this.awareness, update, conn);
      } else if (messageType === MSG_CONTROL) {
        const rawJson = decoding.readVarString(decoder);
        const payload = JSON.parse(rawJson);
        this._handleControlMessage(conn, payload);
      }
    } catch (error) {
      logger.warn("collab_message_error", {
        sessionId: this.sessionId,
        message: error?.message,
      });
    }
  }

  /**
   * Handle custom JSON control events from clients.
   * @param {import("ws").WebSocket} conn
   * @param {Record<string, any>} payload
   */
  _handleControlMessage(conn, payload) {
    if (payload?.type === "doc:flush") {
      this.persistNow({ trigger: "manual" })
        .then(() => {
          this._send(
            conn,
            encodeControlMessage({
              type: "doc:saved",
              savedAt: new Date().toISOString(),
            })
          );
        })
        .catch((err) => {
          logger.error("collab_explicit_flush_failed", {
            sessionId: this.sessionId,
            err,
          });
        });
    }
  }

  /**
   * Detach a socket, remove its remote cursor awareness, and persist if room becomes empty.
   * @param {import("ws").WebSocket} conn
   */
  removeConnection(conn) {
    const meta = this.conns.get(conn);
    if (!meta) return;

    this.conns.delete(conn);

    if (meta.controlledIds.size > 0) {
      awarenessProtocol.removeAwarenessStates(this.awareness, Array.from(meta.controlledIds), null);
    }

    if (this.conns.size === 0) {
      this.persistNow()
        .catch((err) => {
          logger.error("collab_empty_room_persist_failed", {
            sessionId: this.sessionId,
            err,
          });
        })
        .finally(() => {
          if (this.conns.size === 0) {
            this.destroy();
            this.onEmpty(this.sessionId);
          }
        });
    }
  }

  /**
   * Apply a server-initiated session lifecycle event (end, expire, problem switch, join).
   * @param {{ type: string, payload?: Record<string, any> }} event
   */
  handleLifecycleEvent(event) {
    if (event.type === "session:ended" || event.type === "session:expired") {
      this.readOnly = true;
      this.persistNow().catch((err) => {
        logger.error("collab_end_persist_failed", { sessionId: this.sessionId, err });
      });
    } else if (event.type === "session:problem_changed" && event.payload?.problemId) {
      const problem = findProblem(event.payload.problemId);
      if (problem) {
        this.doc.transact(() => {
          const meta = this.doc.getMap("meta");
          meta.set("activeProblemId", problem.id);
          meta.set("problemTitle", problem.title);
          for (const lang of SUPPORTED_LANGUAGES) {
            const yText = this.doc.getText(getLanguageTextKey(lang));
            const starter = problem.starterCode?.[lang] || "";
            if (yText.length > 0) {
              yText.delete(0, yText.length);
            }
            if (starter) {
              yText.insert(0, starter);
            }
          }
        }, "server-problem-switch");
        this.persistNow({ trigger: "problem_switch" }).catch((err) => {
          logger.error("collab_problem_switch_persist_failed", {
            sessionId: this.sessionId,
            err,
          });
        });
      }
    }

    const frame = encodeControlMessage({
      type: event.type,
      ...(event.payload || {}),
    });

    for (const conn of this.conns.keys()) {
      this._send(conn, frame);
    }
  }

  _schedulePersist() {
    this.dirty = true;
    const now = Date.now();
    if (!this.firstDirtyAt) {
      this.firstDirtyAt = now;
    }

    if (now - this.firstDirtyAt >= PERSIST_MAX_WAIT_MS) {
      if (this.persistTimer) {
        clearTimeout(this.persistTimer);
        this.persistTimer = null;
      }
      this.persistNow().catch((err) => {
        logger.error("collab_maxwait_persist_failed", { sessionId: this.sessionId, err });
      });
      return;
    }

    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
    }
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistNow().catch((err) => {
        logger.error("collab_debounced_persist_failed", { sessionId: this.sessionId, err });
      });
    }, PERSIST_DEBOUNCE_MS);
  }

  /**
   * Persist current Yjs document binary state & language snapshots to MongoDB with revision guard.
   * Also appends a deduplicated checkpoint to candidate coding history (capped at 25 entries).
   * @param {{ trigger?: "autosave" | "manual" | "problem_switch" }} [options]
   */
  async persistNow(options = {}) {
    const trigger = options.trigger || "autosave";
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }

    if (this.persistPromise) {
      await this.persistPromise;
      if (!this.dirty) return;
    }

    this.dirty = false;
    this.firstDirtyAt = null;
    const nextRevision = this.revision + 1;

    const encoded = Buffer.from(Y.encodeStateAsUpdate(this.doc));
    const meta = this.doc.getMap("meta");
    const activeLanguage = String(meta.get("activeLanguage") || "javascript");
    const activeProblemId = String(meta.get("activeProblemId") || "");
    const sharedNotes = this.doc.getText("sharedNotes").toString();

    /** @type {Record<string, string>} */
    const codeByLanguage = {};
    for (const lang of CODE_BUFFER_LANGUAGES) {
      const yText = this.doc.getText(getLanguageTextKey(lang));
      if (yText.length > 0) {
        codeByLanguage[lang] = yText.toString();
      }
    }

    const activeCode = codeByLanguage[activeLanguage] || "";
    const checkpointKey = `${activeProblemId}:${activeLanguage}:${activeCode}`;
    const shouldPushCheckpoint =
      activeCode.trim().length > 0 && checkpointKey !== this.lastCheckpointHash;

    /** @type {Record<string, any>} */
    const updateDoc = {
      $set: {
        yjsState: encoded,
        revision: nextRevision,
        activeLanguage,
        activeProblemId,
        codeByLanguage,
        sharedNotes,
        initialized: true,
      },
      $setOnInsert: {
        sessionId: this.sessionId,
      },
    };

    if (shouldPushCheckpoint) {
      updateDoc.$push = {
        history: {
          $each: [
            {
              savedAt: new Date(),
              language: activeLanguage,
              problemId: activeProblemId,
              code: activeCode,
              trigger,
            },
          ],
          $slice: -25,
        },
      };
    }

    this.persistPromise = (async () => {
      try {
        await SessionDocument.findOneAndUpdate(
          {
            sessionId: this.sessionId,
            $or: [{ revision: { $exists: false } }, { revision: { $lt: nextRevision } }],
          },
          updateDoc,
          { upsert: true, new: true }
        );

        this.revision = nextRevision;
        if (shouldPushCheckpoint) {
          this.lastCheckpointHash = checkpointKey;
        }

        await Session.updateOne(
          { _id: this.sessionId },
          {
            $set: {
              language: activeLanguage,
              sharedNotes,
              lastActivityAt: new Date(),
            },
          }
        );
      } catch (err) {
        // Ignore stale revision collision (11000 when a newer revision already landed)
        if (err?.code !== 11000) {
          this.dirty = true;
          throw err;
        }
      } finally {
        this.persistPromise = null;
      }
    })();

    return this.persistPromise;
  }

  /**
   * @param {import("ws").WebSocket} conn
   * @param {Uint8Array} message
   */
  _send(conn, message) {
    if (conn.readyState === 1) {
      conn.send(message, (err) => {
        if (err) {
          logger.debug("collab_send_failed", { sessionId: this.sessionId, message: err.message });
        }
      });
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.doc.off("update", this._onDocUpdate);
    this.awareness.off("update", this._onAwarenessUpdate);
    this.awareness.destroy();
    this.doc.destroy();
  }
}
