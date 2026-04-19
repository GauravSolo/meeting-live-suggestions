"use client";

import { useSession } from "@/lib/session";
import { useSuggestions } from "@/hooks/useSuggestions";
import { SuggestionCard } from "./SuggestionCard";
import type { Suggestion } from "@/lib/types";

type Props = {
  flushSignal: { request: () => Promise<void> };
  onOpenCard: (s: Suggestion) => void;
};

export function SuggestionsColumn({ flushSignal, onOpenCard }: Props) {
  const { state } = useSession();
  const { refresh, isSuggesting } = useSuggestions(flushSignal);

  return (
    <section className="flex h-full min-h-0 flex-col border-r border-border">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink2">
          Live Suggestions
        </h2>
        <div className="flex items-center gap-2">
          {isSuggesting && (
            <span className="flex items-center gap-1.5 text-[11px] text-ink2">
              <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-accent" />
              thinking
            </span>
          )}
          <button
            onClick={() => void refresh()}
            disabled={isSuggesting}
            className="rounded-md border border-border bg-panel2 px-2.5 py-1 text-[11px] text-ink hover:bg-border disabled:opacity-50"
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {state.error && (
        <div className="shrink-0 border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-[12px] text-red-200">
          {state.error}
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
        {state.batches.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-ink2">
            {state.isRecording
              ? "Listening… first batch appears within ~30 seconds."
              : "Start recording to see live suggestions."}
          </div>
        ) : (
          <div className="space-y-5">
            {state.batches.map((batch, idx) => (
              <div key={batch.id} className="animate-fade-in">
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className={
                      "text-[10px] uppercase tracking-widest " +
                      (idx === 0 ? "text-accent" : "text-ink2/70")
                    }
                  >
                    {idx === 0 ? "Latest" : "Earlier"} ·{" "}
                    {new Date(batch.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </span>
                  {batch.trigger === "manual" && (
                    <span className="text-[10px] text-ink2/70">· manual</span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {batch.suggestions.map((s) => (
                    <SuggestionCard
                      key={s.id}
                      suggestion={s}
                      onClick={() => onOpenCard(s)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
