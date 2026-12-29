import { z } from "zod";

export const familyRelationshipSchema = z.enum([
  "SELF",
  "PARENT",
  "SPOUSE",
  "CHILD",
  "OTHER",
]);

export const createFamilyMemberSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  relationship: z.enum(["PARENT", "SPOUSE", "CHILD", "OTHER"]),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => new Date(`${d}T00:00:00+05:30`) <= new Date(), "Date of birth can't be in the future.")
    .optional(),
  /** Picks the WHO growth curves for a child (Plan F1). */
  sex: z.enum(["female", "male"]).optional(),
});

export type CreateFamilyMemberInput = z.infer<typeof createFamilyMemberSchema>;

export const preferredLocaleSchema = z.enum([
  "en",
  "hi",
  "bn",
  "ta",
  "te",
  "mr",
  "gu",
  "kn",
  "ml",
  "pa",
]);

export const updatePreferredLocaleSchema = z.object({
  locale: preferredLocaleSchema,
});

export type UpdatePreferredLocaleInput = z.infer<
  typeof updatePreferredLocaleSchema
>;
