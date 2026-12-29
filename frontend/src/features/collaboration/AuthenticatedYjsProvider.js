import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";
import { getCollaborationWsBaseUrl } from "../../lib/axios";

export const MSG_SYNC = 0;
export const MSG_AWARENESS = 1;
export const MSG_CONTROL = 2;

const RECONNECT_BASE_MS = 500;
const RECONNECT_MAX_MS = 15000;

/**
 * Authenticated Yjs WebSocket synchronization provider.
 * Features:
 * - Fresh Clerk JWT fetched on every connect and reconnect attempt
 * - Binary Yjs sync + awareness protocol + JSON control events
 * - Exponential backoff with jitter
 * - React StrictMode-safe destroy & cleanup
 */
export class AuthenticatedYjsProvider {
  /**
   * @param {{
   *   sessionId: string,
   *   doc: import("yjs").Doc,
   *   getToken: () => Promise<string | null>,
   *   user?: { id: string, name: string, color: string, role?: string },
   *   wsBaseUrl?: string,
   *   onStatusChange?: (status: string) => void,
   *   onSynced?: (synced: boolean) => void,
   *   onControlEvent?: (event: Record<string, any>) => void,
   *   onError?: (error: { code: string, message: string }) => void
   * }} options
   */
  constructor(options) {
    this.sessionId = options.sessionId;
    this.doc = options.doc;
    this.getToken = options.getToken;
    this.user = options.user || null;
    this.wsBaseUrl = (options.wsBaseUrl || getCollaborationWsBaseUrl()).replace(/\/$/, "");

    this.onStatusChange = options.onStatusChange || (() => {});
    this.onSynced = options.onSynced || (() => {});
    this.onControlEvent = options.onControlEvent || (() => {});
    this.onError = options.onError || (() => {});

    this.awareness = new awarenessProtocol.Awareness(this.doc);
    if (this.user) {
      this.awareness.setLocalStateField("user", this.user);
    }

    /** @type {WebSocket | null} */
    this.ws = null;
    this.status = "disconnected";
    this.synced = false;
    this.readOnly = false;
    this.destroyed = false;
    this.reconnectAttempt = 0;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.reconnectTimer = null;

    this._onDocUpdate = this._onDocUpdate.bind(this);
    this._onAwarenessUpdate = this._onAwarenessUpdate.bind(this);
    this._onBeforeUnload = this._onBeforeUnload.bind(this);

    this.doc.on("update", this._onDocUpdate);
    this.awareness.on("update", this._onAwarenessUpdate);
    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", this._onBeforeUnload);
    }
  }

  _setStatus(next) {
    if (this.status === next) return;
    this.status = next;
    this.onStatusChange(next);
  }

  _setSynced(next) {
    if (this.synced === next) return;
    this.synced = next;
    this.onSynced(next);
  }

  async connect() {
    if (this.destroyed) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore close error
      }
      this.ws = null;
    }

    this._setStatus(this.reconnectAttempt > 0 ? "reconnecting" : "connecting");

    let token = null;
    try {
      token = await this.getToken();
    } catch {
      token = null;
    }

    if (this.destroyed) return;

    if (!token) {
      this._setStatus("error");
      this.onError({
        code: "AUTH_TOKEN_MISSING",
        message: "Unable to authenticate real-time editor. Please refresh or sign in again.",
      });
      this._scheduleReconnect();
      return;
    }

    const url = `${this.wsBaseUrl}/${encodeURIComponent(this.sessionId)}`;
    let ws;
    try {
      ws = new WebSocket(url, ["livecodex.v1", `bearer.${token}`]);
    } catch {
      this._setStatus("error");
      this._scheduleReconnect();
      return;
    }

    ws.binaryType = "arraybuffer";
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed || this.ws !== ws) {
        ws.close();
        return;
      }
      this.reconnectAttempt = 0;
      this._setStatus(this.readOnly ? "readonly" : "connected");

      // Send SyncStep1
      const syncEncoder = encoding.createEncoder();
      encoding.writeVarUint(syncEncoder, MSG_SYNC);
      syncProtocol.writeSyncStep1(syncEncoder, this.doc);
      this._sendRaw(encoding.toUint8Array(syncEncoder));

      // Publish local awareness state (cursor + user badge)
      if (this.awareness.getLocalState() !== null) {
        const awEncoder = encoding.createEncoder();
        encoding.writeVarUint(awEncoder, MSG_AWARENESS);
        encoding.writeVarUint8Array(
          awEncoder,
          awarenessProtocol.encodeAwarenessUpdate(this.awareness, [this.doc.clientID])
        );
        this._sendRaw(encoding.toUint8Array(awEncoder));
      }
    };

    ws.onmessage = (event) => {
      if (this.destroyed || this.ws !== ws) return;
      if (!(event.data instanceof ArrayBuffer)) return;
      this._handleMessage(new Uint8Array(event.data));
    };

    ws.onerror = () => {
      if (this.destroyed || this.ws !== ws) return;
      this._setStatus("reconnecting");
    };

    ws.onclose = (event) => {
      if (this.destroyed || this.ws !== ws) return;
      this.ws = null;
      this._setSynced(false);

      // Do not endlessly retry fatal authorization / not-found close codes
      if (event.code === 4401 || event.code === 4403 || event.code === 4404) {
        this._setStatus("error");
        this.onError({
          code: `WS_${event.code}`,
          message:
            event.code === 4403
              ? "You do not have permission to access this collaborative room."
              : event.code === 4404
                ? "This session no longer exists."
                : "Your authentication session expired. Please sign in again.",
        });
        return;
      }

      this._setStatus("reconnecting");
      this._scheduleReconnect();
    };
  }

  _scheduleReconnect() {
    if (this.destroyed) return;
    if (this.reconnectTimer) return;

    const backoff = Math.min(RECONNECT_BASE_MS * 2 ** this.reconnectAttempt, RECONNECT_MAX_MS);
    const jitter = Math.round(Math.random() * 250);
    this.reconnectAttempt += 1;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.destroyed) {
        this.connect();
      }
    }, backoff + jitter);
  }

  reconnectNow() {
    if (this.destroyed) return;
    this.reconnectAttempt = 0;
    this.connect();
  }

  /**
   * Request immediate MongoDB persistence flush (e.g., on Ctrl+S).
   */
  flushPersistence() {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_CONTROL);
    encoding.writeVarString(encoder, JSON.stringify({ type: "doc:flush" }));
    this._sendRaw(encoding.toUint8Array(encoder));
  }

  /**
   * @param {Uint8Array} data
   */
  _handleMessage(data) {
    try {
      const decoder = decoding.createDecoder(data);
      const messageType = decoding.readVarUint(decoder);

      if (messageType === MSG_SYNC) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_SYNC);
        const syncType = syncProtocol.readSyncMessage(decoder, encoder, this.doc, this);
        if (encoding.length(encoder) > 1) {
          this._sendRaw(encoding.toUint8Array(encoder));
        }
        if (syncType === syncProtocol.messageYjsSyncStep2) {
          this._setSynced(true);
        }
      } else if (messageType === MSG_AWARENESS) {
        const update = decoding.readVarUint8Array(decoder);
        awarenessProtocol.applyAwarenessUpdate(this.awareness, update, this);
      } else if (messageType === MSG_CONTROL) {
        const raw = decoding.readVarString(decoder);
        const parsed = JSON.parse(raw);

        if (parsed.type === "room:ready" && parsed.readOnly) {
          this.readOnly = true;
          this._setStatus("readonly");
        } else if (parsed.type === "session:ended" || parsed.type === "session:expired") {
          this.readOnly = true;
          this._setStatus("readonly");
        } else if (parsed.type === "error") {
          this.onError({
            code: parsed.code || "COLLAB_ERROR",
            message: parsed.message || "Collaboration error occurred.",
          });
        }

        this.onControlEvent(parsed);
      }
    } catch {
      // Ignore malformed frame
    }
  }

  /**
   * @param {Uint8Array} update
   * @param {unknown} origin
   */
  _onDocUpdate(update, origin) {
    if (origin === this || this.readOnly) return;
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    this._sendRaw(encoding.toUint8Array(encoder));
  }

  /**
   * @param {{ added: number[], updated: number[], removed: number[] }} changes
   * @param {unknown} origin
   */
  _onAwarenessUpdate({ added, updated, removed }, origin) {
    if (origin === this) return;
    const changed = added.concat(updated, removed);
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_AWARENESS);
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(this.awareness, changed)
    );
    this._sendRaw(encoding.toUint8Array(encoder));
  }

  _onBeforeUnload() {
    awarenessProtocol.removeAwarenessStates(this.awareness, [this.doc.clientID], "window-unload");
  }

  /**
   * @param {Uint8Array} payload
   */
  _sendRaw(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(/** @type {ArrayBufferView<ArrayBuffer>} */ (payload));
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (typeof window !== "undefined") {
      window.removeEventListener("beforeunload", this._onBeforeUnload);
    }

    awarenessProtocol.removeAwarenessStates(this.awareness, [this.doc.clientID], "destroy");
    this.doc.off("update", this._onDocUpdate);
    this.awareness.off("update", this._onAwarenessUpdate);

    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close(1000, "Client disconnected");
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }

    this.awareness.destroy();
    this._setStatus("disconnected");
  }
}
