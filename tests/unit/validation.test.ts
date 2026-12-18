import { describe, expect, it } from "vitest";
import { chatRequestSchema } from "@/lib/validation/chat.schema";
import { CONCEPT_DIMENSIONS, conceptSchema, slugSchema } from "@/lib/validation/content.schema";
import { updateProfileSchema } from "@/lib/validation/user.schema";

const validConcept = {
  slug: "event-loop",
  topicSlug: "javascript",
  title: "The Event Loop",
  difficulty: "intermediate",
  order: 1,
  dimensions: {
    what: "a",
    why: "b",
    howItWorks: "c",
    whereUsed: "d",
    comparisons: "e",
    commonMistakes: ["m"],
    interviewMastery: {
      beginner: ["q"],
      intermediate: ["q"],
      advanced: ["q"],
      followUps: ["q"],
    },
  },
};

describe("chatRequestSchema", () => {
  it("accepts a conversation ending with a user message", () => {
    const result = chatRequestSchema.parse({
      messages: [
        { role: "user", content: "hi" },
        { role: "assistant", content: "hello" },
        { role: "user", content: "explain closures" },
      ],
    });
    expect(result.language).toBe("en");
  });

  it("rejects a conversation that ends with an assistant message", () => {
    expect(() =>
      chatRequestSchema.parse({ messages: [{ role: "assistant", content: "hi" }] }),
    ).toThrow(/last message/);
  });

  it("rejects empty message content", () => {
    expect(() =>
      chatRequestSchema.parse({ messages: [{ role: "user", content: "   " }] }),
    ).toThrow();
  });

  it("rejects more than 30 messages", () => {
    const messages = Array.from({ length: 31 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: "x",
    }));
    messages[30] = { role: "user", content: "x" };
    expect(() => chatRequestSchema.parse({ messages })).toThrow();
  });

  it("rejects unsupported languages", () => {
    expect(() =>
      chatRequestSchema.parse({ messages: [{ role: "user", content: "hi" }], language: "fr" }),
    ).toThrow();
  });
});

describe("slugSchema", () => {
  it.each(["event-loop", "javascript", "react-19"])("accepts %s", (slug) => {
    expect(slugSchema.parse(slug)).toBe(slug);
  });

  it.each(["Event Loop", "../secrets", "a/b", "-leading", "trailing-", "UPPER"])(
    "rejects %s",
    (slug) => {
      expect(() => slugSchema.parse(slug)).toThrow();
    },
  );
});

describe("conceptSchema", () => {
  it("accepts a complete seven-dimension concept", () => {
    expect(() => conceptSchema.parse(validConcept)).not.toThrow();
  });

  it("rejects a concept missing any learning dimension", () => {
    for (const dim of CONCEPT_DIMENSIONS) {
      const broken = structuredClone(validConcept) as Record<string, unknown>;
      const dims = broken.dimensions as Record<string, unknown>;
      delete dims[dim];
      expect(() => conceptSchema.parse(broken), `missing ${dim}`).toThrow();
    }
  });

  it("requires at least one common mistake and one follow-up", () => {
    const broken = structuredClone(validConcept);
    broken.dimensions.commonMistakes = [];
    broken.dimensions.interviewMastery.followUps = [];
    expect(() => conceptSchema.parse(broken)).toThrow();
  });
});

describe("updateProfileSchema", () => {
  it("accepts a partial update", () => {
    expect(updateProfileSchema.parse({ displayName: "Amjad" })).toEqual({ displayName: "Amjad" });
  });

  it("rejects an empty display name", () => {
    expect(() => updateProfileSchema.parse({ displayName: "   " })).toThrow();
  });
});
