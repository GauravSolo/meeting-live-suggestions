"use client";

import { useMemo, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { TranscriptColumn } from "@/components/TranscriptColumn";
import { SuggestionsColumn } from "@/components/SuggestionsColumn";
import { ChatColumn, type ChatColumnHandle } from "@/components/ChatColumn";
import { SettingsDialog } from "@/components/SettingsDialog";
import { useSettings } from "@/lib/settings";

export default function Page() {
  const { hasApiKey, hydrated } = useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const chatRef = useRef<ChatColumnHandle>(null);

  // Shared flush signal: SuggestionsColumn awaits it before generating;
  // TranscriptColumn populates `request` with the live recorder's flushNow.
  const flushSignal = useMemo(
    () => ({ request: async () => {} } as { request: () => Promise<void> }),
    [],
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <Header onOpenSettings={() => setSettingsOpen(true)} />
      {hydrated && !hasApiKey && (
        <FirstRunBanner onOpenSettings={() => setSettingsOpen(true)} />
      )}
      <main className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(280px,1fr)_minmax(360px,1.2fr)_minmax(320px,1fr)]">
        <TranscriptColumn flushSignal={flushSignal} />
        <SuggestionsColumn
          flushSignal={flushSignal}
          onOpenCard={(s) => chatRef.current?.openCard(s)}
        />
        <ChatColumn ref={chatRef} />
      </main>
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

function FirstRunBanner({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-[12.5px] text-amber-200">
      <span>
        Paste your Groq API key to start. It stays in your browser and is sent
        per request to proxy calls.
      </span>
      <button
        onClick={onOpenSettings}
        className="rounded-md border border-amber-500/40 bg-amber-500/20 px-3 py-1 text-[12px] font-medium text-amber-100 hover:bg-amber-500/30"
      >
        Open Settings
      </button>
    </div>
  );
}
