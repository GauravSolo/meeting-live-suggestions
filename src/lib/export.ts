import type { ChatMessage, SuggestionBatch, TranscriptSegment } from "./types";

export type SessionExport = {
  session: {
    startedAt: string | null;
    endedAt: string | null;
    durationMs: number | null;
  };
  transcript: Array<{
    id: string;
    startedAt: string;
    endedAt: string;
    text: string;
  }>;
  suggestionBatches: Array<{
    id: string;
    createdAt: string;
    trigger: "auto" | "manual";
    suggestions: SuggestionBatch["suggestions"];
  }>;
  chat: Array<{
    id: string;
    role: "user" | "assistant";
    createdAt: string;
    content: string;
    sourceCardId?: string;
  }>;
};

export function buildExport(args: {
  startedAt: number | null;
  endedAt: number | null;
  segments: TranscriptSegment[];
  batches: SuggestionBatch[];
  chat: ChatMessage[];
}): SessionExport {
  const { startedAt, endedAt, segments, batches, chat } = args;
  const iso = (n: number) => new Date(n).toISOString();
  return {
    session: {
      startedAt: startedAt ? iso(startedAt) : null,
      endedAt: endedAt ? iso(endedAt) : null,
      durationMs: startedAt && endedAt ? endedAt - startedAt : null,
    },
    transcript: segments.map((s) => ({
      id: s.id,
      startedAt: iso(s.startedAt),
      endedAt: iso(s.endedAt),
      text: s.text,
    })),
    suggestionBatches: [...batches]
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((b) => ({
        id: b.id,
        createdAt: iso(b.createdAt),
        trigger: b.trigger,
        suggestions: b.suggestions,
      })),
    chat: chat.map((m) => ({
      id: m.id,
      role: m.role,
      createdAt: iso(m.createdAt),
      content: m.content,
      sourceCardId: m.sourceCardId,
    })),
  };
}

export function downloadExport(data: SessionExport) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  a.href = url;
  a.download = `twinmind-session-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
