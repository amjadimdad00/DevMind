import { getEnv } from "@/lib/env";
import { isRetryableStatus, ProviderError, type ChatRequest, type ChatResult } from "../types";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

interface GroqChatResponse {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

export async function groqChat(req: ChatRequest, signal: AbortSignal): Promise<ChatResult> {
  const env = getEnv();
  if (!env.GROQ_API_KEY) {
    throw new ProviderError("groq", "GROQ_API_KEY is not configured", false);
  }

  const started = Date.now();
  const res = await fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.GROQ_MODEL,
      messages: req.messages,
      temperature: req.temperature ?? 0.4,
      max_tokens: req.maxTokens ?? 1024,
    }),
    signal,
  });

  if (!res.ok) {
    throw new ProviderError("groq", `Groq responded with HTTP ${res.status}`, isRetryableStatus(res.status), res.status);
  }

  const data = (await res.json()) as GroqChatResponse;
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new ProviderError("groq", "Groq returned an empty response", true);
  }

  return {
    provider: "groq",
    model: env.GROQ_MODEL,
    content,
    inputTokens: data.usage?.prompt_tokens,
    outputTokens: data.usage?.completion_tokens,
    latencyMs: Date.now() - started,
  };
}
