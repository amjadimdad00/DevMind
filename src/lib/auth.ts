import { AppError } from "./errors";
import { getAdminAuth } from "./firebase-admin";

export interface AuthenticatedRequestUser {
  uid: string;
  email?: string;
}

/**
 * Verifies the Firebase ID token from the Authorization header.
 * Identity always comes from the verified token, never from the request body.
 */
export async function requireAuth(req: Request): Promise<AuthenticatedRequestUser> {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);

  if (!match) {
    throw new AppError(401, "UNAUTHENTICATED", "Missing bearer token.");
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(match[1]);
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    throw new AppError(401, "UNAUTHENTICATED", "Invalid or expired token.");
  }
}
