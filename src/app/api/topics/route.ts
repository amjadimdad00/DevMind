import { handleRoute, ok } from "@/lib/api";
import { requireAuth } from "@/lib/auth";
import { listTopicsQuerySchema } from "@/lib/validation/content.schema";
import { listTopics } from "@/services/content.service";

export const GET = handleRoute(async (req) => {
  await requireAuth(req);
  const url = new URL(req.url);
  const query = listTopicsQuerySchema.parse(Object.fromEntries(url.searchParams));
  return ok(await listTopics(query));
});
