import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { handleRoute, parseBody } from "@/lib/api";
import { AppError } from "@/lib/errors";

async function call(handler: () => Promise<Response>) {
  const route = handleRoute(async () => handler());
  const res = await route(new Request("http://localhost/test"), undefined);
  return { status: res.status, body: await res.json() };
}

describe("handleRoute error mapping", () => {
  it("returns AppError status, code and message", async () => {
    const { status, body } = await call(async () => {
      throw new AppError(429, "QUOTA_EXCEEDED", "Limit reached.");
    });
    expect(status).toBe(429);
    expect(body).toEqual({
      success: false,
      error: { code: "QUOTA_EXCEEDED", message: "Limit reached." },
    });
  });

  it("maps zod validation failures to 400 with field details", async () => {
    const schema = z.object({ name: z.string().min(3) });
    const { status, body } = await call(async () => {
      schema.parse({ name: "a" });
      return new Response("unreachable");
    });
    expect(status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details[0].field).toBe("name");
  });

  it("never leaks internal error messages to the client", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { status, body } = await call(async () => {
      throw new Error("secret database password is abc123");
    });
    expect(status).toBe(500);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(body)).not.toContain("abc123");
    spy.mockRestore();
  });
});

describe("parseBody", () => {
  const schema = z.object({ title: z.string() });

  it("returns parsed data for valid JSON", async () => {
    const req = new Request("http://localhost", {
      method: "POST",
      body: JSON.stringify({ title: "hi" }),
    });
    await expect(parseBody(req, schema)).resolves.toEqual({ title: "hi" });
  });

  it("throws INVALID_JSON for malformed bodies", async () => {
    const req = new Request("http://localhost", { method: "POST", body: "{not json" });
    await expect(parseBody(req, schema)).rejects.toMatchObject({
      status: 400,
      code: "INVALID_JSON",
    });
  });
});
