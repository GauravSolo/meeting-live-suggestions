import { errorJson, GROQ_BASE, readApiKey } from "@/lib/groq";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const apiKey = readApiKey(req);
  if (!apiKey) return errorJson(401, "Missing Groq API key");

  const inbound = await req.formData();
  const audio = inbound.get("audio");
  if (!(audio instanceof Blob)) {
    return errorJson(400, "Missing audio blob");
  }

  const forward = new FormData();
  const fileName = (inbound.get("filename") as string) || "chunk.webm";
  forward.append("file", audio, fileName);
  forward.append("model", "whisper-large-v3");
  forward.append("response_format", "verbose_json");
  forward.append("temperature", "0");
  const language = inbound.get("language");
  if (typeof language === "string" && language) {
    forward.append("language", language);
  }

  const res = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}` },
    body: forward,
  });

  if (!res.ok) {
    const text = await res.text();
    return errorJson(res.status, text || `Groq error ${res.status}`);
  }

  const data = (await res.json()) as {
    text?: string;
    duration?: number;
  };

  return Response.json({
    text: (data.text ?? "").trim(),
    durationMs: Math.round((data.duration ?? 0) * 1000),
  });
}
