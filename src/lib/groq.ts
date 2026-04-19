export const GROQ_BASE = "https://api.groq.com/openai/v1";

export type GroqMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export function readApiKey(req: Request): string | null {
  const header = req.headers.get("x-groq-key");
  if (!header) return null;
  const trimmed = header.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function errorJson(status: number, error: string) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export async function groqChatJson(opts: {
  apiKey: string;
  model: string;
  messages: GroqMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonObject?: boolean;
  reasoningEffort?: "low" | "medium" | "high";
}): Promise<{ content: string }> {
  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${opts.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens,
      stream: false,
      ...(opts.reasoningEffort
        ? { reasoning_effort: opts.reasoningEffort }
        : {}),
      ...(opts.jsonObject ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new GroqHttpError(res.status, text || `Groq error ${res.status}`);
  }
  const data = (await res.json()) as {
    choices: Array<{ message: { content: string } }>;
  };
  const content = data.choices?.[0]?.message?.content ?? "";
  return { content };
}

export async function groqChatStream(opts: {
  apiKey: string;
  model: string;
  messages: GroqMessage[];
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: "low" | "medium" | "high";
  signal?: AbortSignal;
}): Promise<Response> {
  const upstream = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${opts.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens,
      stream: true,
      ...(opts.reasoningEffort
        ? { reasoning_effort: opts.reasoningEffort }
        : {}),
    }),
    signal: opts.signal,
  });
  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => "");
    throw new GroqHttpError(
      upstream.status,
      text || `Groq error ${upstream.status}`,
    );
  }
  return upstream;
}

export class GroqHttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
