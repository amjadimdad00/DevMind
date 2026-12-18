import { getEnv } from "@/lib/env";
import { isRetryableStatus, ProviderError, type ChatRequest, type ChatResult } from "../types";

interface GeminiGenerateResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

export async function geminiChat(req: ChatRequest, signal: AbortSignal): Promise<ChatResult> {
  const env = getEnv();
  if (!env.GEMINI_API_KEY) {
    throw new ProviderError("gemini", "GEMINI_API_KEY is not configured", false);
  }

  // Gemini takes system instructions separately from the conversation turns.
  const systemText = req.messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const contents = req.messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const started = Date.now();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
      contents,
      generationConfig: {
        temperature: req.temperature ?? 0.4,
        maxOutputTokens: req.maxTokens ?? 1024,
      },
    }),
    signal,
  });

  if (!res.ok) {
    throw new ProviderError("gemini", `Gemini responded with HTTP ${res.status}`, isRetryableStatus(res.status), res.status);
  }

  const data = (await res.json()) as GeminiGenerateResponse;
  const content = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  if (!content) {
    throw new ProviderError("gemini", "Gemini returned an empty response", true);
  }

  return {
    provider: "gemini",
    model: env.GEMINI_MODEL,
    content,
    inputTokens: data.usageMetadata?.promptTokenCount,
    outputTokens: data.usageMetadata?.candidatesTokenCount,
    latencyMs: Date.now() - started,
  };
}
