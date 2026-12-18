import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  env: {} as Record<string, unknown>,
  groq: vi.fn(),
  gemini: vi.fn(),
  add: vi.fn(),
}));

vi.mock("@/lib/env", () => ({ getEnv: () => h.env }));
vi.mock("@/lib/ai/providers/groq", () => ({ groqChat: h.groq }));
vi.mock("@/lib/ai/providers/gemini", () => ({ geminiChat: h.gemini }));
vi.mock("@/lib/firestore/collections", () => ({
  aiUsageLogsRef: () => ({ add: h.add }),
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));

import { runChat } from "@/lib/ai/router";
import { ProviderError, type ChatResult } from "@/lib/ai/types";
import { AppError } from "@/lib/errors";

const request = { messages: [{ role: "user" as const, content: "What is a closure?" }] };

const groqOk: ChatResult = { provider: "groq", model: "llama", content: "from groq", latencyMs: 5 };
const geminiOk: ChatResult = { provider: "gemini", model: "gemini", content: "from gemini", latencyMs: 9 };

beforeEach(() => {
  h.env = { GROQ_API_KEY: "g", GEMINI_API_KEY: "x", AI_TIMEOUT_MS: 1000 };
});

describe("runChat provider routing", () => {
  it("uses Groq when it succeeds and never calls Gemini", async () => {
    h.groq.mockResolvedValue(groqOk);

    const result = await runChat(request, "user-1");

    expect(result.provider).toBe("groq");
    expect(h.gemini).not.toHaveBeenCalled();
  });

  it("falls back to Gemini on a retryable Groq error (429)", async () => {
    h.groq.mockRejectedValue(new ProviderError("groq", "rate limited", true, 429));
    h.gemini.mockResolvedValue(geminiOk);

    const result = await runChat(request, "user-1");

    expect(result.provider).toBe("gemini");
    expect(h.gemini).toHaveBeenCalledOnce();
  });

  it("falls back to Gemini when Groq is unreachable (network error)", async () => {
    h.groq.mockRejectedValue(new TypeError("fetch failed"));
    h.gemini.mockResolvedValue(geminiOk);

    const result = await runChat(request, "user-1");

    expect(result.provider).toBe("gemini");
  });

  it("does NOT fall back on a non-retryable error (bad request)", async () => {
    h.groq.mockRejectedValue(new ProviderError("groq", "bad request", false, 400));

    await expect(runChat(request, "user-1")).rejects.toMatchObject({
      status: 502,
      code: "AI_PROVIDER_ERROR",
    });
    expect(h.gemini).not.toHaveBeenCalled();
  });

  it("returns AI_UNAVAILABLE when every provider fails transiently", async () => {
    h.groq.mockRejectedValue(new ProviderError("groq", "down", true, 503));
    h.gemini.mockRejectedValue(new ProviderError("gemini", "down", true, 503));

    await expect(runChat(request, "user-1")).rejects.toMatchObject({
      status: 503,
      code: "AI_UNAVAILABLE",
    });
  });

  it("returns AI_NOT_CONFIGURED when no API key is set", async () => {
    h.env = { AI_TIMEOUT_MS: 1000 };

    const err = await runChat(request, "user-1").catch((e) => e);

    expect(err).toBeInstanceOf(AppError);
    expect(err.code).toBe("AI_NOT_CONFIGURED");
    expect(h.groq).not.toHaveBeenCalled();
  });

  it("only uses Gemini when Groq key is missing", async () => {
    h.env = { GEMINI_API_KEY: "x", AI_TIMEOUT_MS: 1000 };
    h.gemini.mockResolvedValue(geminiOk);

    const result = await runChat(request, "user-1");

    expect(result.provider).toBe("gemini");
    expect(h.groq).not.toHaveBeenCalled();
  });
});

describe("runChat usage logging", () => {
  it("logs a success entry with the user ID and provider", async () => {
    h.groq.mockResolvedValue(groqOk);

    await runChat(request, "user-1");

    expect(h.add).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", provider: "groq", status: "success", task: "chat" }),
    );
  });

  it("logs failed attempts before falling back", async () => {
    h.groq.mockRejectedValue(new ProviderError("groq", "rate limited", true, 429));
    h.gemini.mockResolvedValue(geminiOk);

    await runChat(request, "user-1");

    expect(h.add).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "groq", status: "error" }),
    );
  });

  it("still returns the AI answer if usage logging fails", async () => {
    h.groq.mockResolvedValue(groqOk);
    h.add.mockRejectedValueOnce(new Error("firestore down"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await runChat(request, "user-1");

    expect(result.content).toBe("from groq");
    spy.mockRestore();
  });
});
