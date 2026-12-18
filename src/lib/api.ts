import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ success: true, data }, { status });
}

function fail(status: number, code: string, message: string, details?: unknown): NextResponse {
  return NextResponse.json(
    { success: false, error: { code, message, ...(details ? { details } : {}) } },
    { status },
  );
}

/**
 * Wraps a route handler so every thrown error becomes a consistent JSON response.
 * `C` is the Next.js route context (e.g. `{ params: Promise<{ slug: string }> }`).
 */
export function handleRoute<C = unknown>(
  handler: (req: Request, ctx: C) => Promise<Response>,
) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof AppError) {
        return fail(err.status, err.code, err.message, err.details);
      }
      if (err instanceof ZodError) {
        const details = err.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }));
        return fail(400, "VALIDATION_ERROR", "Request validation failed.", details);
      }
      console.error("[api] Unhandled error:", err);
      return fail(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
    }
  };
}

/** Parses a JSON body. Works with zod schemas that include defaults or refinements. */
export async function parseBody<T>(req: Request, schema: { parse: (input: unknown) => T }): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new AppError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
  return schema.parse(raw);
}
