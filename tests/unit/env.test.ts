import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGINAL_ENV = { ...process.env };

const VALID_ENV = {
  FIREBASE_PROJECT_ID: "demo-project",
  FIREBASE_CLIENT_EMAIL: "svc@demo-project.iam.gserviceaccount.com",
  FIREBASE_PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n",
};

beforeEach(() => {
  vi.resetModules();
  process.env = { ...ORIGINAL_ENV, ...VALID_ENV };
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("getEnv", () => {
  it("applies defaults for optional settings", async () => {
    const { getEnv } = await import("@/lib/env");
    const env = getEnv();
    expect(env.GROQ_MODEL).toBe("llama-3.3-70b-versatile");
    expect(env.AI_TIMEOUT_MS).toBe(20000);
    expect(env.AI_DAILY_REQUEST_LIMIT).toBe(100);
  });

  it("coerces numeric strings from .env into numbers", async () => {
    process.env.AI_TIMEOUT_MS = "5000";
    const { getEnv } = await import("@/lib/env");
    expect(getEnv().AI_TIMEOUT_MS).toBe(5000);
  });

  it("names the missing field in the error message", async () => {
    delete process.env.FIREBASE_PROJECT_ID;
    const { getEnv } = await import("@/lib/env");
    expect(() => getEnv()).toThrow(/FIREBASE_PROJECT_ID/);
  });

  it("rejects an invalid service account email", async () => {
    process.env.FIREBASE_CLIENT_EMAIL = "not-an-email";
    const { getEnv } = await import("@/lib/env");
    expect(() => getEnv()).toThrow(/FIREBASE_CLIENT_EMAIL/);
  });
});
