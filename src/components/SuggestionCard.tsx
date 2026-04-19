"use client";

import type { Suggestion, SuggestionType } from "@/lib/types";

const TYPE_META: Record<
  SuggestionType,
  { label: string; cls: string }
> = {
  question_to_ask: {
    label: "Ask",
    cls: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  talking_point: {
    label: "Say",
    cls: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  },
  answer: {
    label: "Answer",
    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  fact_check: {
    label: "Fact-check",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  clarifying_info: {
    label: "Context",
    cls: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  },
};

type Props = {
  suggestion: Suggestion;
  onClick: () => void;
  disabled?: boolean;
};

export function SuggestionCard({ suggestion, onClick, disabled }: Props) {
  const meta = TYPE_META[suggestion.type];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="card-shadow group flex h-full w-full flex-col gap-2 rounded-lg border border-border bg-panel2 p-3 text-left transition hover:border-accent/50 hover:bg-panel disabled:cursor-not-allowed disabled:opacity-60"
    >
      <div className="flex items-center justify-between">
        <span
          className={
            "rounded-full border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider " +
            meta.cls
          }
        >
          {meta.label}
        </span>
        <span className="text-[10px] text-ink2 opacity-0 transition group-hover:opacity-100">
          Open →
        </span>
      </div>
      <h3 className="text-[13px] font-semibold leading-snug text-ink">
        {suggestion.title}
      </h3>
      <p className="text-[12.5px] leading-relaxed text-ink2 line-clamp-5">
        {suggestion.preview}
      </p>
    </button>
  );
}
