"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSession } from "@/lib/session";
import { useSettings } from "@/lib/settings";
import { newId } from "@/lib/id";

const CHUNK_MS = 30_000;

type TranscribeResponse = { text: string; durationMs: number };

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return undefined;
}

/**
 * Each chunk is a full, standalone audio file so Whisper can decode it.
 *
 * MediaRecorder's timeslice mode only writes container headers on the
 * FIRST `dataavailable` event — subsequent chunks are raw fragments that
 * Whisper rejects. To avoid that we stop-and-restart the recorder every
 * CHUNK_MS, which forces each chunk to end with proper cluster/trailer
 * bytes and the next chunk to start with a fresh header.
 */
export function useRecorder() {
  const {
    state,
    start,
    stop,
    appendSegment,
    setTranscribing,
    setError,
  } = useSession();
  const { settings } = useSettings();

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mimeRef = useRef<string | undefined>(undefined);
  const chunkStartRef = useRef<number>(0);
  const rollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef<Promise<void>>(Promise.resolve());
  const apiKeyRef = useRef<string>(settings.apiKey);
  const isRunningRef = useRef(false);
  const manualFlushPendingRef = useRef(false);
  const flushResolveRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    apiKeyRef.current = settings.apiKey;
  }, [settings.apiKey]);

  const transcribeBlob = useCallback(
    async (blob: Blob, startedAt: number, endedAt: number) => {
      if (blob.size < 1200) return;
      if (!apiKeyRef.current) return;

      setTranscribing(true);
      try {
        const form = new FormData();
        const mime = mimeRef.current || "audio/webm";
        const ext = mime.includes("mp4")
          ? "m4a"
          : mime.includes("ogg")
            ? "ogg"
            : "webm";
        form.append("audio", blob, `chunk-${startedAt}.${ext}`);
        const res = await fetch("/api/transcribe", {
          method: "POST",
          headers: { "x-groq-key": apiKeyRef.current },
          body: form,
        });
        if (!res.ok) {
          const err = await res
            .json()
            .catch(() => ({ error: "Transcribe failed" }));
          // tiny / malformed chunks at session boundaries are expected;
          // don't spam the user with every one
          if (res.status !== 400) {
            setError(err.error || "Transcribe failed");
          }
          return;
        }
        const data = (await res.json()) as TranscribeResponse;
        const text = data.text?.trim() ?? "";
        if (text.length > 0) {
          appendSegment({
            id: newId("seg"),
            startedAt,
            endedAt,
            text,
          });
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Transcribe failed");
      } finally {
        setTranscribing(false);
      }
    },
    [appendSegment, setError, setTranscribing],
  );

  const startSegment = useCallback(() => {
    if (!streamRef.current || !isRunningRef.current) return;
    const mime = mimeRef.current;
    const rec = mime
      ? new MediaRecorder(streamRef.current, { mimeType: mime })
      : new MediaRecorder(streamRef.current);

    const segmentChunks: BlobPart[] = [];
    const segmentStart = Date.now();
    chunkStartRef.current = segmentStart;

    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) segmentChunks.push(e.data);
    };

    rec.onstop = () => {
      const endedAt = Date.now();
      const blob = new Blob(segmentChunks, {
        type: mimeRef.current || "audio/webm",
      });
      inFlightRef.current = inFlightRef.current.then(() =>
        transcribeBlob(blob, segmentStart, endedAt),
      );

      // resolve any pending manual-flush waiter AFTER transcription settles
      if (flushResolveRef.current) {
        const r = flushResolveRef.current;
        flushResolveRef.current = null;
        inFlightRef.current = inFlightRef.current.then(() => r());
      }

      recorderRef.current = null;
      if (isRunningRef.current) {
        // roll into the next 30s segment
        startSegment();
      }
    };

    rec.onerror = (e) => {
      setError(`Recorder error: ${(e as ErrorEvent).message ?? "unknown"}`);
    };

    recorderRef.current = rec;
    rec.start();

    // schedule the natural 30s rotation
    rollTimerRef.current = setTimeout(() => {
      rollTimerRef.current = null;
      if (recorderRef.current && recorderRef.current.state === "recording") {
        try {
          recorderRef.current.stop();
        } catch {
          /* ignore */
        }
      }
    }, CHUNK_MS);
  }, [setError, transcribeBlob]);

  const rotateNow = useCallback(() => {
    if (rollTimerRef.current) {
      clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state === "recording") {
      try {
        recorderRef.current.stop();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (isRunningRef.current) return;
    if (!apiKeyRef.current) {
      setError("Add your Groq API key in Settings to start recording.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      mimeRef.current = pickMimeType();
      isRunningRef.current = true;
      start();
      startSegment();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Microphone permission denied",
      );
    }
  }, [setError, start, startSegment]);

  const flushNow = useCallback(async () => {
    if (!isRunningRef.current || !recorderRef.current) return;
    if (manualFlushPendingRef.current) {
      // another flush is already waiting; just piggy-back on it
      await inFlightRef.current;
      return;
    }
    manualFlushPendingRef.current = true;
    const wait = new Promise<void>((resolve) => {
      flushResolveRef.current = resolve;
    });
    rotateNow();
    await wait;
    await inFlightRef.current;
    manualFlushPendingRef.current = false;
  }, [rotateNow]);

  const stopRecording = useCallback(async () => {
    if (!isRunningRef.current) return;
    isRunningRef.current = false;
    if (rollTimerRef.current) {
      clearTimeout(rollTimerRef.current);
      rollTimerRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state === "recording") {
      await new Promise<void>((resolve) => {
        const prev = rec.onstop;
        rec.onstop = (ev) => {
          if (typeof prev === "function") {
            try {
              (prev as (e: Event) => void).call(rec, ev);
            } catch {
              /* ignore */
            }
          }
          resolve();
        };
        try {
          rec.stop();
        } catch {
          resolve();
        }
      });
    }
    await inFlightRef.current;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
    stop();
  }, [stop]);

  useEffect(() => {
    return () => {
      isRunningRef.current = false;
      if (rollTimerRef.current) clearTimeout(rollTimerRef.current);
      try {
        recorderRef.current?.stop();
      } catch {
        /* ignore */
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return {
    isRecording: state.isRecording,
    startRecording,
    stopRecording,
    flushNow,
  };
}
