import { z } from "zod";

export const doctorSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  speciality: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  offset: z.coerce.number().int().min(0).max(10_000).optional().default(0),
});

export const clinicSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  offset: z.coerce.number().int().min(0).max(10_000).optional().default(0),
});

export type DoctorSearchQuery = z.infer<typeof doctorSearchQuerySchema>;
export type ClinicSearchQuery = z.infer<typeof clinicSearchQuerySchema>;
