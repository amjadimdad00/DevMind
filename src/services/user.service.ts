import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { usersRef, type UserProfile } from "@/lib/firestore/collections";

export interface UserResponse {
  id: string;
  firebaseUid: string;
  email?: string;
  displayName?: string;
  role: UserProfile["role"];
  preferences: UserProfile["preferences"];
  createdAt: string;
  lastLoginAt: string;
}

function toResponse(uid: string, data: UserProfile): UserResponse {
  return {
    id: uid,
    firebaseUid: data.firebaseUid,
    email: data.email,
    displayName: data.displayName,
    role: data.role,
    preferences: data.preferences,
    createdAt: data.createdAt.toDate().toISOString(),
    lastLoginAt: data.lastLoginAt.toDate().toISOString(),
  };
}

/**
 * Returns the profile for a verified Firebase UID, creating it on first sign-in.
 * A transaction prevents duplicate creation when two first requests run in parallel.
 */
export async function getOrCreateUser(uid: string, email?: string): Promise<UserResponse> {
  const ref = usersRef().doc(uid);

  await getAdminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      tx.set(ref, {
        firebaseUid: uid,
        ...(email ? { email } : {}),
        role: "user",
        preferences: { language: "en", voiceEnabled: false },
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        lastLoginAt: FieldValue.serverTimestamp(),
      });
    } else {
      tx.update(ref, {
        lastLoginAt: FieldValue.serverTimestamp(),
        ...(email ? { email } : {}),
      });
    }
  });

  const fresh = await ref.get();
  return toResponse(uid, fresh.data() as UserProfile);
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    language?: UserProfile["preferences"]["language"];
    voiceEnabled?: boolean;
  },
): Promise<UserResponse> {
  await getOrCreateUser(uid);

  const patch: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
  if (updates.displayName !== undefined) patch.displayName = updates.displayName;
  if (updates.language !== undefined) patch["preferences.language"] = updates.language;
  if (updates.voiceEnabled !== undefined) patch["preferences.voiceEnabled"] = updates.voiceEnabled;

  const ref = usersRef().doc(uid);
  await ref.update(patch);

  const fresh = await ref.get();
  return toResponse(uid, fresh.data() as UserProfile);
}
