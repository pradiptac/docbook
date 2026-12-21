import { z } from "zod";

const RED_FLAG_IDS = [
  "chest_pain",
  "breathing",
  "fainting",
  "stroke_signs",
  "severe_bleeding",
  "baby_fever",
  "self_harm",
] as const;

/** POST /api/v1/public/check: answers from the "Check what you need" flow. */
export const symptomCheckSchema = z.object({
  concernSlug: z.string().trim().min(1).max(120).optional(),
  text: z.string().trim().max(200).optional(),
  who: z.enum(["self", "child", "elder"]),
  since: z.enum(["under_2_days", "2_to_7_days", "over_a_week", "months"]),
  redFlags: z.partialRecord(z.enum(RED_FLAG_IDS), z.boolean()).default({}),
  city: z.string().trim().max(80).optional(),
});

export type SymptomCheckInput = z.infer<typeof symptomCheckSchema>;
