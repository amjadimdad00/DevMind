import { handleRoute, ok } from "@/lib/api";

export const GET = handleRoute(async () => ok({ status: "ok" }));
