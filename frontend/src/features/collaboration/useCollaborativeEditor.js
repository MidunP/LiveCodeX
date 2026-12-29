import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Y from "yjs";
import { MonacoBinding } from "y-monaco";
import { AuthenticatedYjsProvider } from "./AuthenticatedYjsProvider";
import { setMonacoInstance } from "./monacoApiShim";

const CURSOR_PALETTE = [
  "#10b981", // emerald
  "#3b82f6", // blue
  "#f59e0b", // amber
  "#ec4899", // pink
  "#8b5cf6", // violet
  "#06b6d4", // cyan
];

/**
 * Deterministic distinct cursor color per user ID.
 * @param {string} userId
 */
export function getParticipantColor(userId) {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return CURSOR_PALETTE[hash % CURSOR_PALETTE.length];
}

function getLanguageTextKey(language) {
  return `code:${language}`;
}

/**
 * Compute minimal single-span prefix/suffix edit between two strings so Y.Text applies
 * true CRDT delta operations instead of replacing the entire document on every keystroke.
 * @param {string} prev
 * @param {string} next
 * @returns {{ index: number, deleteCount: number, insertText: string } | null}
 */
export function computeMinimalTextDiff(prev, next) {
  if (prev === next) return null;
  let start = 0;
  const minLen = Math.min(prev.length, next.length);
  while (start < minLen && prev.charCodeAt(start) === next.charCodeAt(start)) {
    start += 1;
  }

  let prevEnd = prev.length;
  let nextEnd = next.length;
  while (
    prevEnd > start &&
    nextEnd > start &&
    prev.charCodeAt(prevEnd - 1) === next.charCodeAt(nextEnd - 1)
  ) {
    prevEnd -= 1;
    nextEnd -= 1;
  }

  return {
    index: start,
    deleteCount: prevEnd - start,
    insertText: next.slice(start, nextEnd),
  };
}

/**
 * Inject per-client remote cursor & selection CSS rules for y-monaco awareness classes.
 * @param {Map<number, any>} states
 * @param {number} localClientId
 */
function syncRemoteCursorStyles(states, localClientId) {
  if (typeof document === "undefined") return;
  const styleId = "livecodex-yjs-remote-cursors";
  let styleEl = document.getElementById(styleId);
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }

  const rules = [];
  for (const [clientId, state] of states.entries()) {
    if (clientId === localClientId || !state?.user) continue;
    const color = state.user.color || "#3b82f6";
    const safeName = String(state.user.name || "Participant")
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .slice(0, 28);

    rules.push(`
      .yRemoteSelection-${clientId} {
        background-color: ${color}33;
      }
      .yRemoteSelectionHead-${clientId} {
        position: absolute;
        border-left: 2px solid ${color};
        border-top: 2px solid ${color};
        border-bottom: 2px solid ${color};
        height: 100%;
        box-sizing: border-box;
      }
      .yRemoteSelectionHead-${clientId}::after {
        content: "${safeName}";
        position: absolute;
        top: -19px;
        left: -2px;
        background: ${color};
        color: #0b0f14;
        font-size: 10px;
        font-weight: 600;
        font-family: ui-sans-serif, system-ui, sans-serif;
        padding: 1px 6px;
        border-radius: 3px 3px 3px 0;
        white-space: nowrap;
        pointer-events: none;
        z-index: 30;
        box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      }
    `);
  }

  styleEl.textContent = rules.join("\n");
}

/**
 * Real-time collaborative Monaco Editor hook powered by Yjs + y-monaco + AuthenticatedYjsProvider.
 *
 * Handles:
 * - Conflict-free simultaneous editing
 * - Live remote cursors, selections, participant names & distinct colors
 * - Per-language Y.Text buffers so switching languages never loses code
 * - Shared language selection & shared problem switching
 * - Shared collaborative session notes
 * - Read-only lock when session completes
 * - React StrictMode-safe mount/unmount & cleanup
 *
 * @param {{
 *   sessionId?: string,
 *   enabled?: boolean,
 *   readOnly?: boolean,
 *   getToken: () => Promise<string | null>,
 *   user?: { id: string, name: string, role?: string } | null,
 *   initialLanguage?: string,
 *   onSessionEnded?: (payload: any) => void,
 *   onProblemChanged?: (payload: any) => void,
 *   onParticipantJoined?: (payload: any) => void,
 *   onSubmissionCreated?: (payload: any) => void,
 *   onError?: (err: { code: string, message: string }) => void,
 *   onSaved?: (savedAt: string) => void
 * }} options
 */
export function useCollaborativeEditor({
  sessionId,
  enabled = true,
  readOnly = false,
  getToken,
  user,
  initialLanguage = "javascript",
  onSessionEnded,
  onProblemChanged,
  onParticipantJoined,
  onSubmissionCreated,
  onError,
  onSaved,
}) {
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [isSynced, setIsSynced] = useState(false);
  const [isReadOnly, setIsReadOnly] = useState(Boolean(readOnly));
  const [selectedLanguage, setSelectedLanguageState] = useState(initialLanguage);
  const [remoteParticipants, setRemoteParticipants] = useState([]);
  const [sharedNotes, setSharedNotesState] = useState("");
  const [whiteboardStrokes, setWhiteboardStrokes] = useState([]);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [editorMountedNonce, setEditorMountedNonce] = useState(0);

  /** @type {import("react").MutableRefObject<Y.Doc | null>} */
  const docRef = useRef(null);
  /** @type {import("react").MutableRefObject<AuthenticatedYjsProvider | null>} */
  const providerRef = useRef(null);
  /** @type {import("react").MutableRefObject<any>} */
  const editorRef = useRef(null);
  /** @type {import("react").MutableRefObject<any>} */
  const bindingRef = useRef(null);

  // Keep latest callbacks in refs so provider lifecycle never restarts on callback identity changes
  const callbacksRef = useRef({
    getToken,
    onSessionEnded,
    onProblemChanged,
    onParticipantJoined,
    onSubmissionCreated,
    onError,
    onSaved,
  });
  callbacksRef.current = {
    getToken,
    onSessionEnded,
    onProblemChanged,
    onParticipantJoined,
    onSubmissionCreated,
    onError,
    onSaved,
  };

  useEffect(() => {
    setIsReadOnly(Boolean(readOnly));
    if (providerRef.current && readOnly) {
      providerRef.current.readOnly = true;
    }
  }, [readOnly]);

  const userId = user?.id || "";
  const userName = user?.name || "Participant";
  const userRole = user?.role || "participant";

  // 1. Initialize Y.Doc + AuthenticatedYjsProvider per sessionId (StrictMode-safe)
  useEffect(() => {
    if (!enabled || !sessionId || !userId) return undefined;

    const doc = new Y.Doc();
    docRef.current = doc;

    const color = getParticipantColor(userId);
    const provider = new AuthenticatedYjsProvider({
      sessionId,
      doc,
      getToken: () => callbacksRef.current.getToken(),
      user: {
        id: userId,
        name: userName,
        color,
        role: userRole,
      },
      onStatusChange: (status) => setConnectionStatus(status),
      onSynced: (synced) => setIsSynced(synced),
      onError: (err) => callbacksRef.current.onError?.(err),
      onControlEvent: (event) => {
        if (event.type === "room:ready") {
          if (event.readOnly) setIsReadOnly(true);
          if (event.activeLanguage) setSelectedLanguageState(event.activeLanguage);
        } else if (event.type === "session:ended" || event.type === "session:expired") {
          setIsReadOnly(true);
          callbacksRef.current.onSessionEnded?.(event);
        } else if (event.type === "session:problem_changed") {
          callbacksRef.current.onProblemChanged?.(event);
        } else if (event.type === "session:participant_joined") {
          callbacksRef.current.onParticipantJoined?.(event);
        } else if (event.type === "session:submission_created") {
          callbacksRef.current.onSubmissionCreated?.(event);
        } else if (event.type === "doc:saved") {
          setLastSavedAt(event.savedAt || new Date().toISOString());
          callbacksRef.current.onSaved?.(event.savedAt);
        }
      },
    });
    providerRef.current = provider;

    // Observe shared metadata (activeLanguage synced across both participants)
    const metaMap = doc.getMap("meta");
    const onMetaChange = () => {
      const sharedLang = metaMap.get("activeLanguage");
      if (typeof sharedLang === "string" && sharedLang) {
        setSelectedLanguageState(sharedLang);
      }
    };
    metaMap.observe(onMetaChange);

    // Observe shared collaborative notes
    const yNotes = doc.getText("sharedNotes");
    const onNotesChange = () => {
      setSharedNotesState(yNotes.toString());
    };
    yNotes.observe(onNotesChange);
    setSharedNotesState(yNotes.toString());

    // Observe collaborative system-design whiteboard strokes
    const yStrokes = doc.getArray("whiteboardStrokes");
    const onStrokesChange = () => {
      setWhiteboardStrokes(yStrokes.toArray());
    };
    yStrokes.observe(onStrokesChange);
    setWhiteboardStrokes(yStrokes.toArray());

    // Observe remote awareness cursors & participants
    const onAwarenessChange = () => {
      const states = provider.awareness.getStates();
      syncRemoteCursorStyles(states, doc.clientID);

      const list = [];
      const seen = new Set();
      for (const [clientId, state] of states.entries()) {
        if (!state?.user?.id || seen.has(state.user.id)) continue;
        seen.add(state.user.id);
        list.push({
          clientId,
          id: state.user.id,
          name: state.user.name,
          color: state.user.color,
          role: state.user.role,
          isSelf: clientId === doc.clientID,
        });
      }
      setRemoteParticipants(list);
    };
    provider.awareness.on("change", onAwarenessChange);

    provider.connect();
    setEditorMountedNonce((n) => n + 1);

    return () => {
      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }
      metaMap.unobserve(onMetaChange);
      yNotes.unobserve(onNotesChange);
      yStrokes.unobserve(onStrokesChange);
      provider.awareness.off("change", onAwarenessChange);
      provider.destroy();
      doc.destroy();
      providerRef.current = null;
      docRef.current = null;
      setIsSynced(false);
      setRemoteParticipants([]);
    };
  }, [enabled, sessionId, userId, userName, userRole]);

  // 2. Bind Monaco model to active language's Y.Text buffer whenever editor or language changes
  useEffect(() => {
    const editor = editorRef.current;
    const doc = docRef.current;
    const provider = providerRef.current;
    if (!editor || !doc || !provider) return undefined;

    const model = editor.getModel();
    if (!model) return undefined;

    if (bindingRef.current) {
      bindingRef.current.destroy();
      bindingRef.current = null;
    }

    const yText = doc.getText(getLanguageTextKey(selectedLanguage));
    const binding = new MonacoBinding(yText, model, new Set([editor]), provider.awareness);
    bindingRef.current = binding;

    return () => {
      if (bindingRef.current === binding) {
        binding.destroy();
        bindingRef.current = null;
      }
    };
  }, [selectedLanguage, editorMountedNonce]);

  const handleEditorMount = useCallback((editor, monaco) => {
    if (monaco) setMonacoInstance(monaco);
    editorRef.current = editor;
    setEditorMountedNonce((n) => n + 1);
  }, []);

  /**
   * Switch active language across both participants while keeping every language buffer intact.
   */
  const setLanguage = useCallback(
    (nextLang) => {
      setSelectedLanguageState(nextLang);
      const doc = docRef.current;
      if (doc && !isReadOnly) {
        doc.transact(() => {
          doc.getMap("meta").set("activeLanguage", nextLang);
        }, "local-lang-switch");
      }
    },
    [isReadOnly]
  );

  /**
   * Read the current code of the active (or specified) language buffer directly from Yjs.
   */
  const getCode = useCallback(
    (lang = selectedLanguage) => {
      const doc = docRef.current;
      if (!doc) return editorRef.current?.getValue() || "";
      return doc.getText(getLanguageTextKey(lang)).toString();
    },
    [selectedLanguage]
  );

  /**
   * Reset active language buffer to starter code (call ONLY after explicit user confirmation!).
   */
  const resetCode = useCallback(
    (starterCode) => {
      const doc = docRef.current;
      if (!doc || isReadOnly) return;
      const yText = doc.getText(getLanguageTextKey(selectedLanguage));
      doc.transact(() => {
        if (yText.length > 0) {
          yText.delete(0, yText.length);
        }
        if (starterCode) {
          yText.insert(0, starterCode);
        }
      }, "local-reset");
    },
    [selectedLanguage, isReadOnly]
  );

  /**
   * Update shared session notes collaboratively using minimal CRDT delta edits.
   */
  const updateSharedNotes = useCallback(
    (nextText) => {
      setSharedNotesState(nextText);
      const doc = docRef.current;
      if (!doc || isReadOnly) return;
      const yNotes = doc.getText("sharedNotes");
      const diff = computeMinimalTextDiff(yNotes.toString(), nextText);
      if (!diff) return;
      doc.transact(() => {
        if (diff.deleteCount > 0) yNotes.delete(diff.index, diff.deleteCount);
        if (diff.insertText) yNotes.insert(diff.index, diff.insertText);
      }, "local-notes");
    },
    [isReadOnly]
  );

  const saveNow = useCallback(() => {
    providerRef.current?.flushPersistence();
  }, []);

  const reconnect = useCallback(() => {
    providerRef.current?.reconnectNow();
  }, []);

  const formatEditorCode = useCallback(() => {
    editorRef.current?.getAction?.("editor.action.formatDocument")?.run();
  }, []);

  /**
   * Append a vector stroke to the shared Yjs whiteboard array.
   */
  const addWhiteboardStroke = useCallback(
    (stroke) => {
      const doc = docRef.current;
      if (!doc || isReadOnly || !stroke) return;
      const yStrokes = doc.getArray("whiteboardStrokes");
      doc.transact(() => {
        yStrokes.push([{ ...stroke, authorId: userId, authorName: userName }]);
      }, "local-whiteboard");
    },
    [isReadOnly, userId, userName]
  );

  /**
   * Remove the latest stroke authored by this participant (or latest overall for the host).
   */
  const undoWhiteboardStroke = useCallback(() => {
    const doc = docRef.current;
    if (!doc || isReadOnly) return;
    const yStrokes = doc.getArray("whiteboardStrokes");
    const items = yStrokes.toArray();
    if (items.length === 0) return;

    let targetIdx = -1;
    for (let i = items.length - 1; i >= 0; i -= 1) {
      if (items[i]?.authorId === userId) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx === -1 && userRole === "host") {
      targetIdx = items.length - 1;
    }
    if (targetIdx >= 0) {
      doc.transact(() => {
        yStrokes.delete(targetIdx, 1);
      }, "local-whiteboard");
    }
  }, [isReadOnly, userId, userRole]);

  /**
   * Clear all whiteboard strokes across participants (call only after confirmation).
   */
  const clearWhiteboard = useCallback(() => {
    const doc = docRef.current;
    if (!doc || isReadOnly) return;
    const yStrokes = doc.getArray("whiteboardStrokes");
    if (yStrokes.length === 0) return;
    doc.transact(() => {
      yStrokes.delete(0, yStrokes.length);
    }, "local-whiteboard");
  }, [isReadOnly]);

  return useMemo(
    () => ({
      connectionStatus,
      isSynced,
      isReadOnly,
      selectedLanguage,
      remoteParticipants,
      sharedNotes,
      whiteboardStrokes,
      lastSavedAt,
      editorRef,
      handleEditorMount,
      setLanguage,
      getCode,
      resetCode,
      updateSharedNotes,
      addWhiteboardStroke,
      undoWhiteboardStroke,
      clearWhiteboard,
      saveNow,
      reconnect,
      formatEditorCode,
    }),
    [
      connectionStatus,
      isSynced,
      isReadOnly,
      selectedLanguage,
      remoteParticipants,
      sharedNotes,
      whiteboardStrokes,
      lastSavedAt,
      handleEditorMount,
      setLanguage,
      getCode,
      resetCode,
      updateSharedNotes,
      addWhiteboardStroke,
      undoWhiteboardStroke,
      clearWhiteboard,
      saveNow,
      reconnect,
      formatEditorCode,
    ]
  );
}
