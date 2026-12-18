export type ProviderName = "groq" | "gemini";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface ChatResult {
  provider: ProviderName;
  model: string;
  content: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
}

/**
 * Error raised by a provider adapter. `retryable` decides whether the
 * router should try the next provider.
 */
export class ProviderError extends Error {
  readonly provider: ProviderName;
  readonly retryable: boolean;
  readonly status?: number;

  constructor(provider: ProviderName, message: string, retryable: boolean, status?: number) {
    super(message);
    this.name = "ProviderError";
    this.provider = provider;
    this.retryable = retryable;
    this.status = status;
  }
}

export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}
