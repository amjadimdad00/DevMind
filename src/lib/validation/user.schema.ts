import { z } from "zod";

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  preferences: z
    .object({
      language: z.enum(["en", "en-ur"]).optional(),
      voiceEnabled: z.boolean().optional(),
    })
    .optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
