import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const get = vi.fn();
  const q: Record<string, unknown> = {};
  q.where = vi.fn(() => q);
  q.orderBy = vi.fn(() => q);
  q.limit = vi.fn(() => q);
  q.startAfter = vi.fn(() => q);
  q.get = get;
  q.doc = vi.fn((id: string) => ({ id, get: () => h.docGet(id) }));
  return { get, q, docGet: vi.fn() };
});

vi.mock("@/lib/firestore/collections", () => ({
  topicsRef: () => h.q,
  conceptsRef: () => h.q,
}));

import { getConceptBySlug, listTopics } from "@/services/content.service";
import { AppError } from "@/lib/errors";

const topicDoc = (slug: string) => ({
  id: slug,
  data: () => ({ slug, title: slug.toUpperCase(), category: "c", description: "d", order: 1 }),
});

beforeEach(() => {
  h.get.mockReset();
  h.docGet.mockReset();
});

describe("listTopics pagination", () => {
  it("returns a nextCursor when the page is full", async () => {
    h.get.mockResolvedValue({ docs: [topicDoc("a"), topicDoc("b")] });

    const page = await listTopics({ limit: 2 });

    expect(page.items.map((t) => t.slug)).toEqual(["a", "b"]);
    expect(page.nextCursor).toBe("b");
  });

  it("returns null nextCursor on the last, partial page", async () => {
    h.get.mockResolvedValue({ docs: [topicDoc("a")] });

    const page = await listTopics({ limit: 2 });

    expect(page.nextCursor).toBeNull();
  });

  it("filters by category when provided", async () => {
    h.get.mockResolvedValue({ docs: [] });

    await listTopics({ limit: 5, category: "Frontend" });

    expect(h.q.where).toHaveBeenCalledWith("category", "==", "Frontend");
  });

  it("resumes after the cursor document", async () => {
    h.docGet.mockResolvedValue({ exists: true, id: "a" });
    h.get.mockResolvedValue({ docs: [] });

    await listTopics({ limit: 5, cursor: "a" });

    expect(h.q.startAfter).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }));
  });

  it("rejects a cursor that does not exist", async () => {
    h.docGet.mockResolvedValue({ exists: false });

    await expect(listTopics({ limit: 5, cursor: "missing" })).rejects.toMatchObject({
      status: 400,
      code: "INVALID_CURSOR",
    });
  });
});

describe("getConceptBySlug", () => {
  it("returns 404 when the concept does not exist", async () => {
    h.docGet.mockResolvedValue({ exists: false });

    const err = await getConceptBySlug("nope").catch((e) => e);

    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(404);
  });

  it("returns the concept data when it exists", async () => {
    const concept = { slug: "event-loop", title: "The Event Loop" };
    h.docGet.mockResolvedValue({ exists: true, data: () => concept });

    await expect(getConceptBySlug("event-loop")).resolves.toEqual(concept);
  });
});
