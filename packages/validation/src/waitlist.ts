import { z } from "zod";

export const joinWaitlistSchema = z.object({
  doctorSlug: z.string().trim().min(1).max(80),
  preferredDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"),
  practiceLocationId: z.string().min(1).optional(),
  associationId: z.string().min(1).optional(),
  startsAtPref: z.string().datetime({ offset: true }).optional(),
  endsAtPref: z.string().datetime({ offset: true }).optional(),
});

export type JoinWaitlistInput = z.infer<typeof joinWaitlistSchema>;
