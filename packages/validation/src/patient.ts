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
    .optional(),
});

export type CreateFamilyMemberInput = z.infer<typeof createFamilyMemberSchema>;
