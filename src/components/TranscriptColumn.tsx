"use client";

import { useEffect, useRef } from "react";
import { useSession } from "@/lib/session";
import { useRecorder } from "@/hooks/useRecorder";

type Props = {
  flushSignal: { request: () => Promise<void> };
};

export function TranscriptColumn({ flushSignal }: Props) {
  const { state } = useSession();
  const { isRecording, startRecording, stopRecording, flushNow } = useRecorder();

  // expose flushNow to the parent (auto-refresh uses it)
  useEffect(() => {
    flushSignal.request = () => flushNow();
  }, [flushNow, flushSignal]);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const lastLenRef = useRef(0);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    if (state.segments.length > lastLenRef.current) {
      el.scrollTop = el.scrollHeight;
      lastLenRef.current = state.segments.length;
    }
  }, [state.segments]);

  return (
    <section className="flex h-full min-h-0 flex-col border-r border-border">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink2">
          Transcript
        </h2>
        {state.status.transcribing && (
          <span className="flex items-center gap-1.5 text-[11px] text-ink2">
            <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-accent" />
            transcribing
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <button
          onClick={() => (isRecording ? stopRecording() : startRecording())}
          className={
            "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition " +
            (isRecording
              ? "bg-red-500/20 text-red-300 hover:bg-red-500/30"
              : "bg-accent text-bg hover:opacity-90")
          }
        >
          <span
            className={
              "h-2.5 w-2.5 rounded-full " +
              (isRecording ? "animate-pulse-dot bg-red-400" : "bg-bg")
            }
          />
          {isRecording ? "Stop" : "Start"}
        </button>
        <span className="text-[11px] text-ink2">
          {isRecording ? "Chunking every 30s" : "Mic is off"}
        </span>
      </div>

      <div
        ref={scrollerRef}
        className="flex-1 min-h-0 overflow-y-auto px-4 py-3 text-[13.5px] leading-relaxed"
      >
        {state.segments.length === 0 ? (
          <p className="pt-8 text-center text-sm text-ink2">
            Click <span className="text-ink">Start</span> to begin. Transcript
            chunks will appear here every ~30s.
          </p>
        ) : (
          <div className="space-y-3">
            {state.segments.map((s) => (
              <div key={s.id} className="animate-fade-in">
                <div className="text-[10px] uppercase tracking-widest text-ink2/70">
                  {new Date(s.startedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </div>
                <p className="text-ink">{s.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {state.error && (
        <div className="shrink-0 border-t border-red-500/30 bg-red-500/10 px-4 py-2 text-[12px] text-red-200">
          {state.error}
        </div>
      )}
    </section>
  );
}
