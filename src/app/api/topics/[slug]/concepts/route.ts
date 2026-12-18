import { handleRoute, ok } from "@/lib/api";
import { requireAuth } from "@/lib/auth";
import { slugSchema } from "@/lib/validation/content.schema";
import { listConceptsByTopic } from "@/services/content.service";

type RouteContext = { params: Promise<{ slug: string }> };

export const GET = handleRoute<RouteContext>(async (req, { params }) => {
  await requireAuth(req);
  const slug = slugSchema.parse((await params).slug);
  return ok(await listConceptsByTopic(slug));
});
