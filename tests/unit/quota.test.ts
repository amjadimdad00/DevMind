import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const countGet = vi.fn();
  const chain: Record<string, unknown> = {};
  chain.where = vi.fn(() => chain);
  chain.count = vi.fn(() => ({ get: countGet }));
  return { countGet, chain };
});

vi.mock("@/lib/env", () => ({ getEnv: () => ({ AI_DAILY_REQUEST_LIMIT: 3 }) }));
vi.mock("@/lib/firestore/collections", () => ({ aiUsageLogsRef: () => h.chain }));
vi.mock("firebase-admin/firestore", () => ({
  Timestamp: { fromDate: (d: Date) => d },
}));

import { enforceDailyQuota } from "@/lib/ai/quota";
import { AppError } from "@/lib/errors";

beforeEach(() => {
  h.countGet.mockReset();
});

describe("enforceDailyQuota", () => {
  it("allows requests while under the limit", async () => {
    h.countGet.mockResolvedValue({ data: () => ({ count: 2 }) });
    await expect(enforceDailyQuota("user-1")).resolves.toBeUndefined();
  });

  it("blocks requests once the daily limit is reached", async () => {
    h.countGet.mockResolvedValue({ data: () => ({ count: 3 }) });

    await expect(enforceDailyQuota("user-1")).rejects.toMatchObject({
      status: 429,
      code: "QUOTA_EXCEEDED",
    });
  });

  it("counts only the requesting user's logs", async () => {
    h.countGet.mockResolvedValue({ data: () => ({ count: 0 }) });

    await enforceDailyQuota("user-42");

    expect(h.chain.where).toHaveBeenCalledWith("userId", "==", "user-42");
  });

  it("throws an AppError instance", async () => {
    h.countGet.mockResolvedValue({ data: () => ({ count: 99 }) });
    await expect(enforceDailyQuota("u")).rejects.toBeInstanceOf(AppError);
  });
});
