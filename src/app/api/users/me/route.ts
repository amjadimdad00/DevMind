import { handleRoute, ok, parseBody } from "@/lib/api";
import { requireAuth } from "@/lib/auth";
import { updateProfileSchema } from "@/lib/validation/user.schema";
import { getOrCreateUser, updateUserProfile } from "@/services/user.service";

export const GET = handleRoute(async (req) => {
  const authUser = await requireAuth(req);
  return ok(await getOrCreateUser(authUser.uid, authUser.email));
});

export const PATCH = handleRoute(async (req) => {
  const authUser = await requireAuth(req);
  const body = await parseBody(req, updateProfileSchema);

  return ok(
    await updateUserProfile(authUser.uid, {
      displayName: body.displayName,
      language: body.preferences?.language,
      voiceEnabled: body.preferences?.voiceEnabled,
    }),
  );
});
