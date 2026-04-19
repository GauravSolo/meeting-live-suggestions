"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSession } from "@/lib/session";
import { useSettings } from "@/lib/settings";
import { newId } from "@/lib/id";
import type { Suggestion } from "@/lib/types";

const AUTO_INTERVAL_MS = 30_000;

export function useSuggestions(flushSignal: {
  request: () => Promise<void>;
}) {
  const { state, addBatch, setSuggesting, setError, transcriptText } =
    useSession();
  const { settings } = useSettings();

  const inFlightRef = useRef(false);
  const lastTailRef = useRef<string>("");
  const transcriptRef = useRef(transcriptText);
  const batchesRef = useRef(state.batches);
  const settingsRef = useRef(settings);
  const isRecordingRef = useRef(state.isRecording);

  useEffect(() => {
    transcriptRef.current = transcriptText;
  }, [transcriptText]);
  useEffect(() => {
    batchesRef.current = state.batches;
  }, [state.batches]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    isRecordingRef.current = state.isRecording;
  }, [state.isRecording]);

  const runSuggest = useCallback(
    async (trigger: "auto" | "manual") => {
      if (inFlightRef.current) return;
      const s = settingsRef.current;
      if (!s.apiKey) return;

      // Ask the recorder to flush any in-flight audio and wait for
      // the forced chunk to finish transcribing before we fetch.
      try {
        await flushSignal.request();
      } catch {
        /* recorder may not be mounted */
      }

      const transcript = transcriptRef.current;
      const tail = transcript.slice(-s.liveContextChars).trim();
      if (!tail && trigger === "auto") return; // nothing to work with
      if (tail === lastTailRef.current && trigger === "auto") return; // no new content

      inFlightRef.current = true;
      setSuggesting(true);
      try {
        const previousBatches = batchesRef.current.slice(0, 2).map((b) => ({
          titles: b.suggestions.map((x) => x.title),
          types: b.suggestions.map((x) => x.type),
        }));

        const res = await fetch("/api/suggest", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-groq-key": s.apiKey,
          },
          body: JSON.stringify({
            systemPrompt: s.liveSuggestionPrompt,
            recentTranscript: tail || "(no substantive content yet)",
            previousBatches,
          }),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: "Suggest failed" }));
          setError(err.error || "Suggest failed");
          return;
        }

        const data = (await res.json()) as { suggestions: Suggestion[] };
        lastTailRef.current = tail;
        addBatch({
          id: newId("batch"),
          createdAt: Date.now(),
          trigger,
          suggestions: data.suggestions,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Suggest failed");
      } finally {
        inFlightRef.current = false;
        setSuggesting(false);
      }
    },
    [addBatch, flushSignal, setError, setSuggesting],
  );

  // Auto-refresh while recording
  useEffect(() => {
    if (!state.isRecording) return;
    const id = setInterval(() => {
      if (isRecordingRef.current) void runSuggest("auto");
    }, AUTO_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.isRecording, runSuggest]);

  return {
    refresh: () => runSuggest("manual"),
    isSuggesting: state.status.suggesting,
  };
}
