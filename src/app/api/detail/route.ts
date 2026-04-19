import {
  GroqHttpError,
  errorJson,
  groqChatStream,
  readApiKey,
  type GroqMessage,
} from "@/lib/groq";
import { SERVER_DETAIL_CONTEXT_CAP } from "@/lib/prompts";
import { groqToSseResponse } from "@/lib/sse";
import type { Suggestion } from "@/lib/types";

export const runtime = "nodejs";

const MODEL = "openai/gpt-oss-120b";

type Body = {
  systemPrompt: string;
  transcript: string;
  detailContextChars: number;
  card: Suggestion;
  history: Array<{ role: "user" | "assistant"; content: string }>;
};

function trimmedTranscript(transcript: string, limit: number) {
  const cap =
    limit > 0
      ? Math.min(limit, SERVER_DETAIL_CONTEXT_CAP)
      : SERVER_DETAIL_CONTEXT_CAP;
  return transcript.length > cap ? transcript.slice(-cap) : transcript;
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

  if (!body.card) return errorJson(400, "Missing card");

  const transcript = trimmedTranscript(
    body.transcript || "",
    body.detailContextChars,
  );

  const systemContent = `${body.systemPrompt}\n\nTRANSCRIPT (most recent at the end):\n"""\n${transcript || "(empty)"}\n"""`;

  const userContent = `The user tapped this suggestion card:
{
  "type": "${body.card.type}",
  "title": ${JSON.stringify(body.card.title)},
  "preview": ${JSON.stringify(body.card.preview)}
}

Write the detailed answer following the rules in the system prompt.`;

  const messages: GroqMessage[] = [
    { role: "system", content: systemContent },
    ...(body.history || []).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: "user", content: userContent },
  ];

  try {
    const upstream = await groqChatStream({
      apiKey,
      model: MODEL,
      messages,
      temperature: 0.3,
      maxTokens: 1600,
      reasoningEffort: "low",
    });
    return groqToSseResponse(upstream);
  } catch (e) {
    if (e instanceof GroqHttpError) return errorJson(e.status, e.message);
    return errorJson(500, e instanceof Error ? e.message : "Unknown error");
  }
}
