import { z } from "zod";

function isRealCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(y!, m! - 1, d!));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() + 1 === m &&
    probe.getUTCDate() === d
  );
}

export const joinWaitlistSchema = z.object({
  doctorSlug: z.string().trim().min(1).max(80),
  preferredDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD")
    .refine(isRealCalendarDate, "date must be a valid calendar day"),
  practiceLocationId: z.string().min(1).optional(),
  associationId: z.string().min(1).optional(),
  startsAtPref: z.string().datetime({ offset: true }).optional(),
  endsAtPref: z.string().datetime({ offset: true }).optional(),
});

export type JoinWaitlistInput = z.infer<typeof joinWaitlistSchema>;
