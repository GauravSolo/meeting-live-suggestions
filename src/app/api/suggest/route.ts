import {
  errorJson,
  GroqHttpError,
  groqChatJson,
  readApiKey,
  type GroqMessage,
} from "@/lib/groq";
import type { Suggestion, SuggestionType } from "@/lib/types";

export const runtime = "nodejs";

const MODEL = "openai/gpt-oss-120b";

const VALID_TYPES: SuggestionType[] = [
  "question_to_ask",
  "talking_point",
  "answer",
  "fact_check",
  "clarifying_info",
];

type Body = {
  systemPrompt: string;
  recentTranscript: string;
  previousBatches?: Array<{ titles: string[]; types: string[] }>;
};

function buildUserMessage(body: Body): string {
  const parts: string[] = [];
  if (body.previousBatches && body.previousBatches.length > 0) {
    const lines = body.previousBatches
      .map((b, i) => {
        const zipped = b.titles
          .map((t, idx) => `${b.types[idx] ?? "?"}: ${t}`)
          .join(" | ");
        return `  batch ${i + 1}: ${zipped}`;
      })
      .join("\n");
    parts.push(
      `PREVIOUS SUGGESTIONS (do NOT repeat these ideas or titles):\n${lines}`,
    );
  }
  const transcript = body.recentTranscript?.trim() || "(no speech yet)";
  parts.push(`RECENT TRANSCRIPT (most recent at the bottom):\n"""\n${transcript}\n"""`);
  parts.push(
    "Now produce exactly 3 suggestion cards as strict JSON: { \"suggestions\": [...] }.",
  );
  return parts.join("\n\n");
}

function parseSuggestions(raw: string): Suggestion[] | null {
  try {
    const obj = JSON.parse(raw) as {
      suggestions?: Array<Partial<Suggestion>>;
    };
    const arr = obj.suggestions;
    if (!Array.isArray(arr) || arr.length === 0) return null;
    const cleaned: Suggestion[] = [];
    for (const s of arr.slice(0, 3)) {
      if (!s) continue;
      const type = VALID_TYPES.includes(s.type as SuggestionType)
        ? (s.type as SuggestionType)
        : "clarifying_info";
      const title = (s.title ?? "").toString().trim();
      const preview = (s.preview ?? "").toString().trim();
      if (!title || !preview) continue;
      cleaned.push({
        id: `sug_${Math.random().toString(36).slice(2, 10)}`,
        type,
        title,
        preview,
      });
    }
    return cleaned.length === 3 ? cleaned : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const apiKey = readApiKey(req);
  if (!apiKey) return errorJson(401, "Missing Groq API key");

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return errorJson(400, "Invalid JSON body");
  }

  if (!body.systemPrompt) {
    return errorJson(400, "Missing systemPrompt");
  }

  const messages: GroqMessage[] = [
    { role: "system", content: body.systemPrompt },
    { role: "user", content: buildUserMessage(body) },
  ];

  try {
    let { content } = await groqChatJson({
      apiKey,
      model: MODEL,
      messages,
      temperature: 0.4,
      maxTokens: 2000,
      jsonObject: true,
      reasoningEffort: "low",
    });
    let parsed = parseSuggestions(content);

    if (!parsed) {
      const retry = await groqChatJson({
        apiKey,
        model: MODEL,
        messages: [
          ...messages,
          { role: "assistant", content },
          {
            role: "user",
            content:
              "That was not valid. Return ONLY a JSON object with exactly 3 suggestions in `suggestions`.",
          },
        ],
        temperature: 0.3,
        maxTokens: 2000,
        jsonObject: true,
        reasoningEffort: "low",
      });
      content = retry.content;
      parsed = parseSuggestions(content);
    }

    if (!parsed) {
      return errorJson(502, "Model returned invalid suggestions JSON");
    }

    return Response.json({ suggestions: parsed });
  } catch (e) {
    if (e instanceof GroqHttpError) {
      return errorJson(e.status, e.message);
    }
    return errorJson(
      500,
      e instanceof Error ? e.message : "Unknown error",
    );
  }
}
