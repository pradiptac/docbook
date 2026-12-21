import { z } from "zod";

export const doctorSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  speciality: z.string().trim().max(80).optional(),
  /** Highest consultation fee in paise (0 = free only). */
  maxFeePaise: z.coerce.number().int().min(0).max(10_000_000).optional(),
  /** "1"/"true": only doctors who offer video consults. */
  video: z.preprocess(
    (v) => (v === "1" || v === "true" || v === true ? true : undefined),
    z.literal(true).optional(),
  ),
  /** "1"/"true": only doctors who make home visits. */
  homeVisit: z.preprocess(
    (v) => (v === "1" || v === "true" || v === true ? true : undefined),
    z.literal(true).optional(),
  ),
  gender: z.enum(["FEMALE", "MALE"]).optional(),
  /** Spoken language name, e.g. "Hindi". */
  language: z.string().trim().min(1).max(40).optional(),
  minRating: z.coerce.number().min(1).max(5).optional(),
  /** Has a bookable slot today, by tomorrow, or within 7 days. */
  available: z.enum(["today", "tomorrow", "week"]).optional(),
  /** InsuranceProvider id: doctors who accept it directly or via a clinic. */
  insurer: z.string().trim().min(1).max(40).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  offset: z.coerce.number().int().min(0).max(10_000).optional(),
});

export const clinicSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  offset: z.coerce.number().int().min(0).max(10_000).optional(),
});

export type DoctorSearchQuery = z.infer<typeof doctorSearchQuerySchema>;
export type ClinicSearchQuery = z.infer<typeof clinicSearchQuerySchema>;
