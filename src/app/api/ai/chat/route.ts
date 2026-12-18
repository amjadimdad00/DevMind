import { handleRoute, ok, parseBody } from "@/lib/api";
import { requireAuth } from "@/lib/auth";
import { chatRequestSchema } from "@/lib/validation/chat.schema";
import { tutorChat } from "@/services/ai.service";
import { getOrCreateUser } from "@/services/user.service";

export const POST = handleRoute(async (req) => {
  const authUser = await requireAuth(req);
  const body = await parseBody(req, chatRequestSchema);

  await getOrCreateUser(authUser.uid, authUser.email);

  const result = await tutorChat({
    userId: authUser.uid,
    messages: body.messages,
    language: body.language,
  });

  return ok(result);
});
