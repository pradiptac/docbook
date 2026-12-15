import { z } from "zod";

/** Shared Zod schemas. Auth and domain schemas land in Phase 2+. */

export const healthQuerySchema = z.object({
  deep: z
    .enum(["0", "1", "true", "false"])
    .optional()
    .transform((v) => v === "1" || v === "true"),
});

export type HealthQuery = z.infer<typeof healthQuerySchema>;
