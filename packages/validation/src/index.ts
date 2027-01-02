import { z } from "zod";

export * from "./auth";
export * from "./phone";
export * from "./doctor";
export * from "./clinic";
export * from "./clinic-ops";
export * from "./schedule";
export * from "./maps";
export * from "./association";
export * from "./appointment";
export * from "./discovery";
export * from "./discovery-extras";
export * from "./patient";
export * from "./payment";
export * from "./admin";
export * from "./admin-doctors";
export * from "./admin-clinics";
export * from "./device";
export * from "./cms";
export * from "./abdm";
export * from "./assistant";
export * from "./prescription";
export * from "./rx-language";
export * from "./rx-safety";
export * from "./consult";
export * from "./offers";
export * from "./labs";
export * from "./community";
export * from "./review";
export * from "./waitlist";
export * from "./api-key";
export * from "./oauth";
export * from "./webhook";
export * from "./insurance";
export * from "./openapi";

/** Shared Zod schemas. */

export const healthQuerySchema = z.object({
  // Preserve undefined when omitted so callers can default to a deep probe.
  deep: z
    .enum(["0", "1", "true", "false"])
    .optional()
    .transform((v) =>
      v === undefined ? undefined : v === "1" || v === "true",
    ),
});

export type HealthQuery = z.infer<typeof healthQuerySchema>;
export * from "./symptom-check";
export * from "./doctor-assistant";
export * from "./privacy";
export * from "./tourism";
export * from "./phone-health";
