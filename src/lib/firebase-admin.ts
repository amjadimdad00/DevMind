import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getEnv } from "./env";

// Cache on globalThis so Next.js dev hot reloads reuse the same instances
// instead of re-initializing (which throws "Firestore has already been initialized").
const globalForFirebase = globalThis as unknown as {
  __devmindFirestore?: Firestore;
};

function getAdminApp(): App {
  const existing = getApps();
  if (existing.length > 0) return existing[0];

  const env = getEnv();
  return initializeApp({
    credential: cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    }),
  });
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

/** Firestore via the Admin SDK. Client access is blocked by firestore.rules. */
export function getAdminDb(): Firestore {
  if (!globalForFirebase.__devmindFirestore) {
    const db = getFirestore(getAdminApp());
    db.settings({ ignoreUndefinedProperties: true });
    globalForFirebase.__devmindFirestore = db;
  }
  return globalForFirebase.__devmindFirestore;
}
