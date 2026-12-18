import { Timestamp } from "firebase-admin/firestore";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { aiUsageLogsRef } from "@/lib/firestore/collections";

/** Enforces a per-user daily request limit (UTC day). Uses a server-side count, not a full read. */
export async function enforceDailyQuota(userId: string): Promise<void> {
  const limit = getEnv().AI_DAILY_REQUEST_LIMIT;

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const snapshot = await aiUsageLogsRef()
    .where("userId", "==", userId)
    .where("createdAt", ">=", Timestamp.fromDate(startOfDay))
    .count()
    .get();

  if (snapshot.data().count >= limit) {
    throw new AppError(429, "QUOTA_EXCEEDED", "Daily AI usage limit reached. Please try again tomorrow.");
  }
}
