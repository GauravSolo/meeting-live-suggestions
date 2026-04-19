"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
} from "react";
import type {
  ChatMessage,
  SuggestionBatch,
  TranscriptSegment,
} from "./types";

type SessionState = {
  isRecording: boolean;
  startedAt: number | null;
  endedAt: number | null;
  segments: TranscriptSegment[];
  batches: SuggestionBatch[]; // newest first
  chat: ChatMessage[];
  status: {
    transcribing: boolean;
    suggesting: boolean;
    chatStreaming: boolean;
  };
  error: string | null;
};

type Action =
  | { type: "START"; at: number }
  | { type: "STOP"; at: number }
  | { type: "SET_TRANSCRIBING"; value: boolean }
  | { type: "SET_SUGGESTING"; value: boolean }
  | { type: "SET_CHAT_STREAMING"; value: boolean }
  | { type: "APPEND_SEGMENT"; segment: TranscriptSegment }
  | { type: "ADD_BATCH"; batch: SuggestionBatch }
  | { type: "ADD_CHAT_MESSAGE"; message: ChatMessage }
  | { type: "APPEND_CHAT_DELTA"; id: string; delta: string }
  | { type: "SET_ERROR"; error: string | null };

const initial: SessionState = {
  isRecording: false,
  startedAt: null,
  endedAt: null,
  segments: [],
  batches: [],
  chat: [],
  status: { transcribing: false, suggesting: false, chatStreaming: false },
  error: null,
};

function reducer(state: SessionState, action: Action): SessionState {
  switch (action.type) {
    case "START":
      return {
        ...state,
        isRecording: true,
        startedAt: state.startedAt ?? action.at,
        endedAt: null,
        error: null,
      };
    case "STOP":
      return { ...state, isRecording: false, endedAt: action.at };
    case "SET_TRANSCRIBING":
      return {
        ...state,
        status: { ...state.status, transcribing: action.value },
      };
    case "SET_SUGGESTING":
      return {
        ...state,
        status: { ...state.status, suggesting: action.value },
      };
    case "SET_CHAT_STREAMING":
      return {
        ...state,
        status: { ...state.status, chatStreaming: action.value },
      };
    case "APPEND_SEGMENT":
      if (!action.segment.text.trim()) return state;
      return { ...state, segments: [...state.segments, action.segment] };
    case "ADD_BATCH":
      return { ...state, batches: [action.batch, ...state.batches] };
    case "ADD_CHAT_MESSAGE":
      return { ...state, chat: [...state.chat, action.message] };
    case "APPEND_CHAT_DELTA":
      return {
        ...state,
        chat: state.chat.map((m) =>
          m.id === action.id ? { ...m, content: m.content + action.delta } : m,
        ),
      };
    case "SET_ERROR":
      return { ...state, error: action.error };
    default:
      return state;
  }
}

type SessionContextValue = {
  state: SessionState;
  start: () => void;
  stop: () => void;
  setTranscribing: (v: boolean) => void;
  setSuggesting: (v: boolean) => void;
  setChatStreaming: (v: boolean) => void;
  appendSegment: (segment: TranscriptSegment) => void;
  addBatch: (batch: SuggestionBatch) => void;
  addChatMessage: (message: ChatMessage) => void;
  appendChatDelta: (id: string, delta: string) => void;
  setError: (error: string | null) => void;
  transcriptText: string;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);

  const start = useCallback(() => dispatch({ type: "START", at: Date.now() }), []);
  const stop = useCallback(() => dispatch({ type: "STOP", at: Date.now() }), []);
  const setTranscribing = useCallback(
    (v: boolean) => dispatch({ type: "SET_TRANSCRIBING", value: v }),
    [],
  );
  const setSuggesting = useCallback(
    (v: boolean) => dispatch({ type: "SET_SUGGESTING", value: v }),
    [],
  );
  const setChatStreaming = useCallback(
    (v: boolean) => dispatch({ type: "SET_CHAT_STREAMING", value: v }),
    [],
  );
  const appendSegment = useCallback(
    (segment: TranscriptSegment) =>
      dispatch({ type: "APPEND_SEGMENT", segment }),
    [],
  );
  const addBatch = useCallback(
    (batch: SuggestionBatch) => dispatch({ type: "ADD_BATCH", batch }),
    [],
  );
  const addChatMessage = useCallback(
    (message: ChatMessage) => dispatch({ type: "ADD_CHAT_MESSAGE", message }),
    [],
  );
  const appendChatDelta = useCallback(
    (id: string, delta: string) =>
      dispatch({ type: "APPEND_CHAT_DELTA", id, delta }),
    [],
  );
  const setError = useCallback(
    (error: string | null) => dispatch({ type: "SET_ERROR", error }),
    [],
  );

  const transcriptText = useMemo(
    () => state.segments.map((s) => s.text).join(" ").trim(),
    [state.segments],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      state,
      start,
      stop,
      setTranscribing,
      setSuggesting,
      setChatStreaming,
      appendSegment,
      addBatch,
      addChatMessage,
      appendChatDelta,
      setError,
      transcriptText,
    }),
    [
      state,
      start,
      stop,
      setTranscribing,
      setSuggesting,
      setChatStreaming,
      appendSegment,
      addBatch,
      addChatMessage,
      appendChatDelta,
      setError,
      transcriptText,
    ],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
