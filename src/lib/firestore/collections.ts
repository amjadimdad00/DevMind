import type { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";

export const COLLECTIONS = {
  users: "users",
  aiUsageLogs: "aiUsageLogs",
  topics: "topics",
  concepts: "concepts",
} as const;

/** Document ID for users is the Firebase Auth UID. */
export interface UserProfile {
  firebaseUid: string;
  email?: string;
  displayName?: string;
  role: "user" | "admin";
  preferences: {
    language: "en" | "en-ur";
    voiceEnabled: boolean;
  };
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt: Timestamp;
}

export interface AIUsageLog {
  userId: string;
  provider: "groq" | "gemini";
  model?: string;
  status: "success" | "error";
  task: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  error?: string;
  createdAt: Timestamp;
}

export const usersRef = () => getAdminDb().collection(COLLECTIONS.users);
export const aiUsageLogsRef = () => getAdminDb().collection(COLLECTIONS.aiUsageLogs);
export const topicsRef = () => getAdminDb().collection(COLLECTIONS.topics);
export const conceptsRef = () => getAdminDb().collection(COLLECTIONS.concepts);
