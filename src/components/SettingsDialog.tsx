"use client";

import { useEffect, useState } from "react";
import { DEFAULT_SETTINGS, useSettings } from "@/lib/settings";
import type { Settings } from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function SettingsDialog({ open, onClose }: Props) {
  const { settings, update, resetField } = useSettings();
  const [draft, setDraft] = useState<Settings>(settings);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  if (!open) return null;

  const save = () => {
    update(draft);
    onClose();
  };

  const field =
    "w-full rounded-md bg-panel2 border border-border text-ink px-3 py-2 text-sm outline-none focus:border-accent/70";
  const label = "text-[11px] uppercase tracking-wider text-ink2";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="card-shadow relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-border bg-panel p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Settings</h2>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-ink2 hover:bg-panel2"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className={label}>Groq API Key</label>
              <button
                className="text-[11px] text-ink2 hover:text-ink"
                onClick={() => setShowKey((s) => !s)}
              >
                {showKey ? "Hide" : "Show"}
              </button>
            </div>
            <input
              type={showKey ? "text" : "password"}
              autoComplete="off"
              spellCheck={false}
              value={draft.apiKey}
              onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
              placeholder="gsk_…"
              className={field}
            />
            <p className="mt-1 text-[11px] text-ink2">
              Stored only in your browser. Sent per request to our server to
              proxy Groq calls. Never persisted server-side.
            </p>
          </div>

          <PromptField
            title="Live Suggestion Prompt"
            value={draft.liveSuggestionPrompt}
            onChange={(v) => setDraft({ ...draft, liveSuggestionPrompt: v })}
            onReset={() =>
              setDraft({
                ...draft,
                liveSuggestionPrompt: DEFAULT_SETTINGS.liveSuggestionPrompt,
              })
            }
            minRows={8}
          />

          <PromptField
            title="Detailed Answer Prompt"
            value={draft.detailAnswerPrompt}
            onChange={(v) => setDraft({ ...draft, detailAnswerPrompt: v })}
            onReset={() =>
              setDraft({
                ...draft,
                detailAnswerPrompt: DEFAULT_SETTINGS.detailAnswerPrompt,
              })
            }
            minRows={6}
          />

          <PromptField
            title="Chat Prompt"
            value={draft.chatPrompt}
            onChange={(v) => setDraft({ ...draft, chatPrompt: v })}
            onReset={() =>
              setDraft({ ...draft, chatPrompt: DEFAULT_SETTINGS.chatPrompt })
            }
            minRows={4}
          />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={label}>Live context (chars)</label>
              <input
                type="number"
                min={500}
                max={20000}
                value={draft.liveContextChars}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    liveContextChars: Number(e.target.value) || 0,
                  })
                }
                className={field}
              />
              <p className="mt-1 text-[11px] text-ink2">
                Tail of transcript sent to the suggest prompt. Default 3500.
              </p>
            </div>
            <div>
              <label className={label}>Detail/chat context (0 = full)</label>
              <input
                type="number"
                min={0}
                max={200000}
                value={draft.detailContextChars}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    detailContextChars: Number(e.target.value) || 0,
                  })
                }
                className={field}
              />
              <p className="mt-1 text-[11px] text-ink2">
                Tail of transcript sent to detail/chat. 0 = full (capped at
                60k).
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setDraft(DEFAULT_SETTINGS)}
              className="text-xs text-ink2 hover:text-ink"
            >
              Reset all to defaults
            </button>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="rounded-md border border-border bg-panel2 px-3 py-1.5 text-sm hover:bg-border"
              >
                Cancel
              </button>
              <button
                onClick={save}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-bg hover:opacity-90"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PromptField({
  title,
  value,
  onChange,
  onReset,
  minRows,
}: {
  title: string;
  value: string;
  onChange: (v: string) => void;
  onReset: () => void;
  minRows: number;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-[11px] uppercase tracking-wider text-ink2">
          {title}
        </label>
        <button
          onClick={onReset}
          className="text-[11px] text-ink2 hover:text-ink"
        >
          Reset
        </button>
      </div>
      <textarea
        rows={minRows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md bg-panel2 border border-border text-ink px-3 py-2 text-[13px] font-mono leading-relaxed outline-none focus:border-accent/70"
      />
    </div>
  );
}
