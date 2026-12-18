import { FieldValue } from "firebase-admin/firestore";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { aiUsageLogsRef } from "@/lib/firestore/collections";
import { geminiChat } from "./providers/gemini";
import { groqChat } from "./providers/groq";
import {
  ProviderError,
  type ChatRequest,
  type ChatResult,
  type ProviderName,
} from "./types";

interface ProviderEntry {
  name: ProviderName;
  enabled: boolean;
  run: (req: ChatRequest, signal: AbortSignal) => Promise<ChatResult>;
}

/** Order is the priority: Groq first, Gemini as fallback. */
function getProviders(): ProviderEntry[] {
  const env = getEnv();
  const all: ProviderEntry[] = [
    { name: "groq", enabled: Boolean(env.GROQ_API_KEY), run: groqChat },
    { name: "gemini", enabled: Boolean(env.GEMINI_API_KEY), run: geminiChat },
  ];
  return all.filter((p) => p.enabled);
}

/** Only transient failures fall through to the next provider. */
function isRetryable(err: unknown): boolean {
  if (err instanceof ProviderError) return err.retryable;
  if (err instanceof Error && err.name === "AbortError") return true; // timeout
  if (err instanceof TypeError) return true; // network failure from fetch
  return false;
}

interface UsageEntry {
  userId: string;
  provider: ProviderName;
  status: "success" | "error";
  latencyMs: number;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  error?: string;
}

/** Logging must never break a user's request, so failures are only reported. */
async function logUsage(entry: UsageEntry): Promise<void> {
  try {
    await aiUsageLogsRef().add({
      ...entry,
      task: "chat",
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    console.error("[ai] Failed to write usage log:", err);
  }
}

/**
 * Runs a chat completion with Groq first and Gemini as fallback.
 * Never retries indefinitely and never fabricates a response.
 */
export async function runChat(
  req: ChatRequest,
  userId: string,
): Promise<ChatResult> {
  const providers = getProviders();
  if (providers.length === 0) {
    throw new AppError(
      503,
      "AI_NOT_CONFIGURED",
      "No AI provider is configured on the server.",
    );
  }

  const timeoutMs = getEnv().AI_TIMEOUT_MS;

  for (const provider of providers) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const started = Date.now();

    try {
      const result = await provider.run(req, controller.signal);
      await logUsage({
        userId,
        provider: provider.name,
        status: "success",
        latencyMs: result.latencyMs,
        model: result.model,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
      });
      return result;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unknown provider error";
      await logUsage({
        userId,
        provider: provider.name,
        status: "error",
        latencyMs: Date.now() - started,
        error: message.slice(0, 500),
      });

      if (!isRetryable(err)) {
        throw new AppError(
          502,
          "AI_PROVIDER_ERROR",
          "The AI provider could not process this request.",
        );
      }
      // Retryable: fall through to the next provider.
    } finally {
      clearTimeout(timer);
    }
  }

  throw new AppError(
    503,
    "AI_UNAVAILABLE",
    "AI is temporarily unavailable. Please try again shortly.",
  );
}
