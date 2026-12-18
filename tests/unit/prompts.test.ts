import { describe, expect, it } from "vitest";
import { buildTutorSystemPrompt } from "@/lib/ai/prompts/tutor.prompts";

describe("buildTutorSystemPrompt", () => {
  it("forces English with Latin script for the en mode", () => {
    const prompt = buildTutorSystemPrompt("en");
    expect(prompt).toContain("Always reply in English");
    expect(prompt).not.toContain("Roman Urdu only");
  });

  it("forbids Devanagari and Urdu script in en-ur mode", () => {
    const prompt = buildTutorSystemPrompt("en-ur");
    expect(prompt).toContain("Roman Urdu");
    expect(prompt).toContain("Never use Devanagari");
  });
});
