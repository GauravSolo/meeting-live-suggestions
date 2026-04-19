export type TranscriptSegment = {
  id: string;
  startedAt: number;
  endedAt: number;
  text: string;
};

export type SuggestionType =
  | "question_to_ask"
  | "talking_point"
  | "answer"
  | "fact_check"
  | "clarifying_info";

export type Suggestion = {
  id: string;
  type: SuggestionType;
  title: string;
  preview: string;
};

export type SuggestionBatch = {
  id: string;
  createdAt: number;
  trigger: "auto" | "manual";
  suggestions: Suggestion[];
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  createdAt: number;
  content: string;
  sourceCardId?: string;
};

export type Settings = {
  apiKey: string;
  liveSuggestionPrompt: string;
  detailAnswerPrompt: string;
  chatPrompt: string;
  liveContextChars: number;
  detailContextChars: number;
};

export type GroqError = { error: string };
