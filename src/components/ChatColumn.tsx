"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { useSession } from "@/lib/session";
import { useChatStream } from "@/hooks/useChatStream";
import type { Suggestion } from "@/lib/types";

export type ChatColumnHandle = {
  openCard: (card: Suggestion) => void;
};

export const ChatColumn = forwardRef<ChatColumnHandle>(function ChatColumn(
  _props,
  ref,
) {
  const { state } = useSession();
  const { sendText, openCard, isStreaming } = useChatStream();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({ openCard }), [openCard]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [state.chat.length, state.chat.at(-1)?.content]);

  const submit = () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput("");
    void sendText(text);
  };

  return (
    <section className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink2">
          Chat
        </h2>
        {isStreaming && (
          <span className="flex items-center gap-1.5 text-[11px] text-ink2">
            <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-accent" />
            answering
          </span>
        )}
      </div>

      <div
        ref={scrollRef}
        className="flex-1 min-h-0 space-y-3 overflow-y-auto px-4 py-4"
      >
        {state.chat.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-ink2">
            Tap a suggestion or ask anything about the conversation.
          </div>
        ) : (
          state.chat.map((m) => (
            <div
              key={m.id}
              className={
                "animate-fade-in " +
                (m.role === "user" ? "flex justify-end" : "flex justify-start")
              }
            >
              <div
                className={
                  "max-w-[85%] rounded-lg px-3 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap " +
                  (m.role === "user"
                    ? "bg-accent/15 text-ink border border-accent/30"
                    : "bg-panel2 text-ink border border-border")
                }
              >
                {m.content || (
                  <span className="text-ink2">
                    <span className="animate-pulse-dot">…</span>
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="shrink-0 border-t border-border p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="Ask anything about this conversation…"
            rows={1}
            className="flex-1 resize-none rounded-md border border-border bg-panel2 px-3 py-2 text-[13.5px] outline-none focus:border-accent/70"
          />
          <button
            onClick={submit}
            disabled={!input.trim() || isStreaming}
            className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-bg hover:opacity-90 disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </div>
    </section>
  );
});
