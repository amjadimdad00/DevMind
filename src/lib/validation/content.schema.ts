import { z } from "zod";

/** URL-safe slug: lowercase letters, digits, hyphens. Also used as the Firestore document ID. */
export const slugSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, digits and hyphens.");

export const topicSchema = z.object({
  slug: slugSchema,
  title: z.string().min(1).max(150),
  category: z.string().min(1).max(50),
  description: z.string().min(1).max(500),
  order: z.number().int().nonnegative(),
});

/**
 * The seven learning dimensions every concept must cover.
 * A concept is incomplete if any dimension is missing.
 */
export const CONCEPT_DIMENSIONS = [
  "what",
  "why",
  "howItWorks",
  "whereUsed",
  "comparisons",
  "commonMistakes",
  "interviewMastery",
] as const;

export const conceptSchema = z.object({
  slug: slugSchema,
  topicSlug: slugSchema,
  title: z.string().min(1).max(150),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  order: z.number().int().nonnegative(),
  dimensions: z.object({
    what: z.string().min(1),
    why: z.string().min(1),
    howItWorks: z.string().min(1),
    whereUsed: z.string().min(1),
    comparisons: z.string().min(1),
    commonMistakes: z.array(z.string().min(1)).min(1),
    interviewMastery: z.object({
      beginner: z.array(z.string().min(1)).min(1),
      intermediate: z.array(z.string().min(1)).min(1),
      advanced: z.array(z.string().min(1)).min(1),
      followUps: z.array(z.string().min(1)).min(1),
    }),
  }),
});

export const listTopicsQuerySchema = z.object({
  category: z.string().trim().min(1).max(50).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: slugSchema.optional(),
});

export type Topic = z.infer<typeof topicSchema>;
export type Concept = z.infer<typeof conceptSchema>;
export type ListTopicsQuery = z.infer<typeof listTopicsQuerySchema>;
