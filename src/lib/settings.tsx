"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Settings } from "./types";
import {
  DEFAULT_CHAT_PROMPT,
  DEFAULT_DETAIL_ANSWER_PROMPT,
  DEFAULT_DETAIL_CONTEXT_CHARS,
  DEFAULT_LIVE_CONTEXT_CHARS,
  DEFAULT_LIVE_SUGGESTION_PROMPT,
} from "./prompts";

const STORAGE_KEY = "twinmind.settings.v1";

export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  liveSuggestionPrompt: DEFAULT_LIVE_SUGGESTION_PROMPT,
  detailAnswerPrompt: DEFAULT_DETAIL_ANSWER_PROMPT,
  chatPrompt: DEFAULT_CHAT_PROMPT,
  liveContextChars: DEFAULT_LIVE_CONTEXT_CHARS,
  detailContextChars: DEFAULT_DETAIL_CONTEXT_CHARS,
};

type SettingsContextValue = {
  settings: Settings;
  hydrated: boolean;
  update: (patch: Partial<Settings>) => void;
  resetField: <K extends keyof Settings>(key: K) => void;
  hasApiKey: boolean;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

function loadFromStorage(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setSettings(loadFromStorage());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
  }, [settings, hydrated]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetField = useCallback(<K extends keyof Settings>(key: K) => {
    setSettings((prev) => ({ ...prev, [key]: DEFAULT_SETTINGS[key] }));
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      hydrated,
      update,
      resetField,
      hasApiKey: settings.apiKey.trim().length > 0,
    }),
    [settings, hydrated, update, resetField],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}
