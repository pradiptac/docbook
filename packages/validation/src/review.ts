import { z } from "zod";

export const createReviewSchema = z.object({
  appointmentId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

/** Doctor review of the visit physician, or clinic review of the branch visit. */
export const createReviewTargetSchema = createReviewSchema.extend({
  target: z.enum(["doctor", "clinic"]).default("doctor"),
});

export const moderateReviewSchema = z.object({
  hidden: z.boolean().optional(),
  flagged: z.boolean().optional(),
  moderationNote: z.string().trim().max(500).optional(),
  kind: z.enum(["doctor", "clinic"]).optional(),
});

export const reportReviewSchema = z.object({
  reason: z.string().trim().max(500).optional(),
  kind: z.enum(["doctor", "clinic"]).default("doctor"),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type CreateReviewTargetInput = z.infer<typeof createReviewTargetSchema>;
export type ModerateReviewInput = z.infer<typeof moderateReviewSchema>;
export type ReportReviewInput = z.infer<typeof reportReviewSchema>;
