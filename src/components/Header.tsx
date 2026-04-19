"use client";

import { ExportButton } from "./ExportButton";
import { useSettings } from "@/lib/settings";

type Props = {
  onOpenSettings: () => void;
};

export function Header({ onOpenSettings }: Props) {
  const { hasApiKey, hydrated } = useSettings();

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
      <div className="flex items-center gap-2">
        <div className="h-6 w-6 rounded-md bg-gradient-to-br from-accent to-fuchsia-400" />
        <span className="text-sm font-semibold tracking-tight">TwinMind</span>
        <span className="ml-2 text-[11px] uppercase tracking-widest text-ink2">
          Live Suggestions
        </span>
      </div>
      <div className="flex items-center gap-2">
        {hydrated && !hasApiKey && (
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">
            API key required
          </span>
        )}
        <ExportButton />
        <button
          onClick={onOpenSettings}
          className="rounded-md border border-border bg-panel2 px-3 py-1.5 text-xs text-ink hover:bg-border"
        >
          ⚙ Settings
        </button>
      </div>
    </header>
  );
}
