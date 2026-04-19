"use client";

import { useCallback, useRef } from "react";
import { useSession } from "@/lib/session";
import { useSettings } from "@/lib/settings";
import { newId } from "@/lib/id";
import type { ChatMessage, Suggestion } from "@/lib/types";

type StreamMode =
  | { kind: "chat"; text: string }
  | { kind: "detail"; card: Suggestion };

async function consumeSse(
  res: Response,
  onDelta: (d: string) => void,
  onError: (m: string) => void,
) {
  const reader = res.body?.getReader();
  if (!reader) {
    onError("No stream body");
    return;
  }
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload) continue;
      if (payload === "[DONE]") return;
      try {
        const json = JSON.parse(payload) as {
          delta?: string;
          error?: string;
        };
        if (json.error) onError(json.error);
        else if (json.delta) onDelta(json.delta);
      } catch {
        // ignore
      }
    }
  }
}

export function useChatStream() {
  const {
    state,
    transcriptText,
    addChatMessage,
    appendChatDelta,
    setChatStreaming,
    setError,
  } = useSession();
  const { settings } = useSettings();

  const inFlightRef = useRef(false);

  const run = useCallback(
    async (mode: StreamMode) => {
      if (inFlightRef.current) return;
      if (!settings.apiKey) {
        setError("Add your Groq API key in Settings.");
        return;
      }

      const now = Date.now();
      const userMessage: ChatMessage = {
        id: newId("msg"),
        role: "user",
        createdAt: now,
        content:
          mode.kind === "chat"
            ? mode.text
            : `${friendlyCardLabel(mode.card.type)}: ${mode.card.title}`,
        sourceCardId: mode.kind === "detail" ? mode.card.id : undefined,
      };
      addChatMessage(userMessage);

      const assistantId = newId("msg");
      addChatMessage({
        id: assistantId,
        role: "assistant",
        createdAt: Date.now(),
        content: "",
      });

      inFlightRef.current = true;
      setChatStreaming(true);

      try {
        const history = [...state.chat, userMessage].map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const endpoint = mode.kind === "chat" ? "/api/chat" : "/api/detail";
        const body =
          mode.kind === "chat"
            ? {
                systemPrompt: settings.chatPrompt,
                transcript: transcriptText,
                detailContextChars: settings.detailContextChars,
                history,
              }
            : {
                systemPrompt: settings.detailAnswerPrompt,
                transcript: transcriptText,
                detailContextChars: settings.detailContextChars,
                card: mode.card,
                history,
              };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-groq-key": settings.apiKey,
          },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const err = await res
            .json()
            .catch(() => ({ error: "Chat request failed" }));
          setError(err.error || "Chat request failed");
          appendChatDelta(
            assistantId,
            "_(request failed — see error banner)_",
          );
          return;
        }

        await consumeSse(
          res,
          (delta) => appendChatDelta(assistantId, delta),
          (msg) => setError(msg),
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : "Stream failed");
      } finally {
        inFlightRef.current = false;
        setChatStreaming(false);
      }
    },
    [
      settings,
      state.chat,
      transcriptText,
      addChatMessage,
      appendChatDelta,
      setChatStreaming,
      setError,
    ],
  );

  return {
    sendText: (text: string) => run({ kind: "chat", text }),
    openCard: (card: Suggestion) => run({ kind: "detail", card }),
    isStreaming: state.status.chatStreaming,
  };
}

function friendlyCardLabel(type: Suggestion["type"]): string {
  switch (type) {
    case "question_to_ask":
      return "Tell me more about asking";
    case "talking_point":
      return "Expand this talking point";
    case "answer":
      return "Full answer";
    case "fact_check":
      return "Fact-check details";
    case "clarifying_info":
      return "More context";
  }
}
