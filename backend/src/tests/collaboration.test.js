import http from "node:http";
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import WebSocket from "ws";
import * as Y from "yjs";
import * as syncProtocol from "y-protocols/sync";
import * as awarenessProtocol from "y-protocols/awareness";
import * as encoding from "lib0/encoding";
import * as decoding from "lib0/decoding";

import { createApp } from "../app.js";
import {
  attachCollaborationServer,
  setTestWsTokenVerifier,
} from "../collaboration/collaborationServer.js";
import {
  getLanguageTextKey,
  MSG_AWARENESS,
  MSG_CONTROL,
  MSG_SYNC,
} from "../collaboration/protocol.js";
import { HARNESS_MARKER } from "../services/execution/adapters.js";
import { setExecutionProviderForTest } from "../services/execution/executionService.js";
import {
  clearTestDatabase,
  configureMockStreamAdapter,
  configureTestAuth,
  startTestDatabase,
  stopTestDatabase,
} from "./testHelpers.js";

const TOKENS = {
  hostToken: {
    clerkId: "collab_host",
    firstName: "Alice",
    lastName: "Host",
    email: "alice.collab@example.com",
  },
  candToken: {
    clerkId: "collab_cand",
    firstName: "Bob",
    lastName: "Candidate",
    email: "bob.collab@example.com",
  },
  outsiderToken: {
    clerkId: "collab_outsider",
    firstName: "Mallory",
    lastName: "Outsider",
    email: "mallory@example.com",
  },
};

/**
 * Helper test client implementing the exact Yjs sync + awareness + control protocol over WebSocket.
 */
function createCollabClient(wsUrl, token) {
  return new Promise((resolve, reject) => {
    const doc = new Y.Doc();
    const awareness = new awarenessProtocol.Awareness(doc);
    /** @type {any[]} */
    const controlEvents = [];
    let synced = false;
    let readyPayload = null;

    const ws = new WebSocket(`${wsUrl}?token=${encodeURIComponent(token)}`);
    ws.binaryType = "arraybuffer";

    const sendDocUpdate = (update, origin) => {
      if (origin === "remote") return;
      if (ws.readyState !== WebSocket.OPEN) return;
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MSG_SYNC);
      syncProtocol.writeUpdate(enc, update);
      ws.send(encoding.toUint8Array(enc));
    };

    const sendAwarenessUpdate = ({ added, updated, removed }, origin) => {
      if (origin === "remote") return;
      if (ws.readyState !== WebSocket.OPEN) return;
      const changed = added.concat(updated, removed);
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MSG_AWARENESS);
      encoding.writeVarUint8Array(enc, awarenessProtocol.encodeAwarenessUpdate(awareness, changed));
      ws.send(encoding.toUint8Array(enc));
    };

    doc.on("update", sendDocUpdate);
    awareness.on("update", sendAwarenessUpdate);

    const checkResolved = () => {
      if (synced && readyPayload) {
        resolve({
          ws,
          doc,
          awareness,
          controlEvents,
          readyPayload,
          flush: () => {
            const enc = encoding.createEncoder();
            encoding.writeVarUint(enc, MSG_CONTROL);
            encoding.writeVarString(enc, JSON.stringify({ type: "doc:flush" }));
            ws.send(encoding.toUint8Array(enc));
          },
          close: () =>
            new Promise((res) => {
              doc.off("update", sendDocUpdate);
              awareness.off("update", sendAwarenessUpdate);
              if (ws.readyState === WebSocket.CLOSED) return res();
              ws.once("close", () => res());
              ws.close();
            }),
        });
      }
    };

    ws.on("open", () => {
      const enc = encoding.createEncoder();
      encoding.writeVarUint(enc, MSG_SYNC);
      syncProtocol.writeSyncStep1(enc, doc);
      ws.send(encoding.toUint8Array(enc));
    });

    ws.on("message", (raw) => {
      const data = new Uint8Array(/** @type {ArrayBuffer} */ (raw));
      const dec = decoding.createDecoder(data);
      const msgType = decoding.readVarUint(dec);

      if (msgType === MSG_SYNC) {
        const enc = encoding.createEncoder();
        encoding.writeVarUint(enc, MSG_SYNC);
        const syncType = syncProtocol.readSyncMessage(dec, enc, doc, "remote");
        if (encoding.length(enc) > 1) {
          ws.send(encoding.toUint8Array(enc));
        }
        if (syncType === syncProtocol.messageYjsSyncStep2) {
          synced = true;
          checkResolved();
        }
      } else if (msgType === MSG_AWARENESS) {
        const update = decoding.readVarUint8Array(dec);
        awarenessProtocol.applyAwarenessUpdate(awareness, update, "remote");
      } else if (msgType === MSG_CONTROL) {
        const parsed = JSON.parse(decoding.readVarString(dec));
        controlEvents.push(parsed);
        if (parsed.type === "room:ready") {
          readyPayload = parsed;
          checkResolved();
        }
      }
    });

    ws.on("error", (err) => reject(err));
    ws.on("unexpected-response", (_req, res) => {
      reject(new Error(`WS_REJECTED_${res.statusCode}`));
    });
  });
}

async function waitForCondition(predicate, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error("Timed out waiting for condition");
}

describe("Phase 3: Real-Time Yjs Collaboration WebSocket Server", () => {
  const app = createApp();
  /** @type {http.Server} */
  let server;
  /** @type {ReturnType<typeof attachCollaborationServer>} */
  let collab;
  let baseUrl;
  let wsBaseUrl;

  beforeAll(async () => {
    await startTestDatabase();
    configureTestAuth(TOKENS);
    configureMockStreamAdapter();

    setTestWsTokenVerifier(async (token) => {
      const profile = TOKENS[token];
      if (!profile) return null;
      return {
        clerkId: profile.clerkId,
        clerkUser: {
          firstName: profile.firstName,
          lastName: profile.lastName,
          email: profile.email,
        },
      };
    });

    server = http.createServer(app);
    collab = attachCollaborationServer(server);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = /** @type {import("node:net").AddressInfo} */ (server.address());
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsBaseUrl = `ws://127.0.0.1:${addr.port}/ws/collaboration`;
  });

  beforeEach(async () => {
    await clearTestDatabase();
    configureMockStreamAdapter();
  });

  afterAll(async () => {
    if (collab) await collab.shutdown();
    if (server) await new Promise((resolve) => server.close(() => resolve()));
    await stopTestDatabase();
  });

  it("converges simultaneous edits, syncs cursor awareness, preserves per-language buffers, persists across refresh, and isolates sessions", async () => {
    // Host creates session A and session B
    const resA = await request(baseUrl)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "two-sum" });
    const sessionA = resA.body.session._id;

    const resB = await request(baseUrl)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "reverse-string" });
    const sessionB = resB.body.session._id;

    // Candidate joins session A
    await request(baseUrl)
      .post(`/api/sessions/${sessionA}/join`)
      .set("Authorization", "Bearer candToken");

    // Outsider is rejected (403) when attempting to open WebSocket to session A
    await expect(createCollabClient(`${wsBaseUrl}/${sessionA}`, "outsiderToken")).rejects.toThrow(
      "WS_REJECTED_403"
    );

    // Unauthenticated connection is rejected (401)
    await expect(createCollabClient(`${wsBaseUrl}/${sessionA}`, "invalid_token")).rejects.toThrow(
      "WS_REJECTED_401"
    );

    // Host and Candidate connect simultaneously to session A
    const [clientHost, clientCand] = await Promise.all([
      createCollabClient(`${wsBaseUrl}/${sessionA}`, "hostToken"),
      createCollabClient(`${wsBaseUrl}/${sessionA}`, "candToken"),
    ]);

    // Starter code initialized exactly once (no duplicate starter text!)
    const jsKey = getLanguageTextKey("javascript");
    const hostInitial = clientHost.doc.getText(jsKey).toString();
    expect(hostInitial).toContain("function twoSum(nums, target)");
    expect(hostInitial.match(/function twoSum/g)?.length).toBe(1);
    expect(clientCand.doc.getText(jsKey).toString()).toBe(hostInitial);

    // Simultaneous typing from both participants
    clientHost.doc.getText(jsKey).insert(0, "// Host line\n");
    clientCand.doc
      .getText(jsKey)
      .insert(clientCand.doc.getText(jsKey).length, "\n// Candidate line");

    await waitForCondition(
      () =>
        clientHost.doc.getText(jsKey).toString() === clientCand.doc.getText(jsKey).toString() &&
        clientHost.doc.getText(jsKey).toString().includes("// Host line") &&
        clientHost.doc.getText(jsKey).toString().includes("// Candidate line")
    );

    // Cursor awareness propagation
    clientHost.awareness.setLocalStateField("user", {
      name: "Alice Host",
      color: "#10b981",
    });

    await waitForCondition(() => {
      const states = Array.from(clientCand.awareness.getStates().values());
      return states.some((s) => s?.user?.name === "Alice Host");
    });

    // Separate language buffer preserved on switch
    const pyKey = getLanguageTextKey("python");
    clientCand.doc.getText(pyKey).insert(0, "# Python edit\n");
    await waitForCondition(() =>
      clientHost.doc.getText(pyKey).toString().includes("# Python edit")
    );
    // JavaScript buffer still intact
    expect(clientHost.doc.getText(jsKey).toString()).toContain("// Candidate line");

    // Collaborative whiteboard strokes sync across participants and persist to MongoDB
    clientHost.doc.getArray("whiteboardStrokes").push([
      {
        id: "stroke-1",
        tool: "arrow",
        color: "#22c55e",
        width: 2,
        points: [
          [10, 20],
          [140, 90],
        ],
      },
    ]);
    await waitForCondition(
      () => clientCand.doc.getArray("whiteboardStrokes").toArray().length === 1
    );

    // Explicit flush + disconnect both + reconnect -> state restored from MongoDB
    clientHost.flush();
    await waitForCondition(() => clientHost.controlEvents.some((ev) => ev.type === "doc:saved"));

    const expectedJs = clientHost.doc.getText(jsKey).toString();
    const expectedPy = clientHost.doc.getText(pyKey).toString();

    await clientHost.close();
    await clientCand.close();

    // Reconnect after full disconnect (simulating refresh / server room eviction)
    const reconnected = await createCollabClient(`${wsBaseUrl}/${sessionA}`, "candToken");
    expect(reconnected.doc.getText(jsKey).toString()).toBe(expectedJs);
    expect(reconnected.doc.getText(pyKey).toString()).toBe(expectedPy);
    expect(reconnected.doc.getArray("whiteboardStrokes").toArray()).toHaveLength(1);

    // Session isolation: session B has its own independent starter code
    const clientSessionB = await createCollabClient(`${wsBaseUrl}/${sessionB}`, "hostToken");
    expect(clientSessionB.doc.getText(jsKey).toString()).toContain("function reverseString");
    expect(clientSessionB.doc.getText(jsKey).toString()).not.toContain("// Host line");

    // Host ends session A -> connected participant receives real-time session:ended & becomes read-only
    await request(baseUrl)
      .post(`/api/sessions/${sessionA}/end`)
      .set("Authorization", "Bearer hostToken");

    await waitForCondition(() =>
      reconnected.controlEvents.some((ev) => ev.type === "session:ended")
    );

    // Attempting to edit after session ended triggers SESSION_READ_ONLY rejection
    reconnected.doc.getText(jsKey).insert(0, "// Illegal edit after end\n");
    await waitForCondition(() =>
      reconnected.controlEvents.some((ev) => ev.code === "SESSION_READ_ONLY")
    );

    await reconnected.close();
    await clientSessionB.close();
  });

  it("persists candidate coding history checkpoints and reconciles host problem switch after room eviction", async () => {
    const created = await request(baseUrl)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "two-sum" });
    const sessionId = created.body.session._id;

    // Connect, edit, save checkpoint, then disconnect (evicts room from memory)
    const client1 = await createCollabClient(`${wsBaseUrl}/${sessionId}`, "hostToken");
    const jsKey = getLanguageTextKey("javascript");
    client1.doc.getText(jsKey).insert(0, "// checkpoint 1\n");
    client1.flush();
    await waitForCondition(() => client1.controlEvents.some((ev) => ev.type === "doc:saved"));
    await client1.close();

    // Host switches problem via REST while no sockets are connected
    const switchRes = await request(baseUrl)
      .patch(`/api/sessions/${sessionId}/problem`)
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "valid-palindrome" });
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.session.problemId).toBe("valid-palindrome");

    // Reconnect: room reconciles against DB and serves valid-palindrome starter code
    const client2 = await createCollabClient(`${wsBaseUrl}/${sessionId}`, "hostToken");
    expect(client2.doc.getText(jsKey).toString()).toContain("function isPalindrome");
    await client2.close();

    // Summary includes coding history checkpoints
    const summaryRes = await request(baseUrl)
      .get(`/api/sessions/${sessionId}/summary`)
      .set("Authorization", "Bearer hostToken");
    expect(summaryRes.status).toBe(200);
    expect(Array.isArray(summaryRes.body.codeHistory)).toBe(true);
    expect(summaryRes.body.codeHistory.length).toBeGreaterThanOrEqual(2);
  });

  it("broadcasts live session:submission_created events to interviewer when candidate submits", async () => {
    const created = await request(baseUrl)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "two-sum" });
    const sessionId = created.body.session._id;

    await request(baseUrl)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer candToken");

    const hostClient = await createCollabClient(`${wsBaseUrl}/${sessionId}`, "hostToken");

    setExecutionProviderForTest({
      name: "mock",
      getLanguages: async () => [],
      execute: async () => ({
        success: true,
        status: "accepted",
        stdout: `${HARNESS_MARKER}${JSON.stringify({
          results: [
            { ok: true, value: [0, 1], timeMs: 1 },
            { ok: true, value: [1, 2], timeMs: 1 },
            { ok: true, value: [0, 1], timeMs: 1 },
            { ok: true, value: [2, 4], timeMs: 1 },
            { ok: true, value: [0, 3], timeMs: 1 },
            { ok: true, value: [2, 3], timeMs: 1 },
          ],
        })}`,
        stderr: "",
        compileOutput: "",
        executionTime: 12,
        memory: 4096,
        exitCode: 0,
      }),
    });

    try {
      const submitRes = await request(baseUrl)
        .post("/api/execution/submit")
        .set("Authorization", "Bearer candToken")
        .send({
          problemId: "two-sum",
          language: "javascript",
          code: "function twoSum() { return [0, 1]; }",
          sessionId,
        });
      expect(submitRes.status).toBe(200);

      await waitForCondition(() =>
        hostClient.controlEvents.some(
          (ev) => ev.type === "session:submission_created" && ev.status === "accepted"
        )
      );
    } finally {
      setExecutionProviderForTest(null);
      await hostClient.close();
    }
  });
});
