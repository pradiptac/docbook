import { z } from "zod";

export const registerDeviceSchema = z.object({
  token: z.string().trim().min(8).max(512),
  platform: z.enum(["ios", "android", "web", "unknown"]).default("unknown"),
  appVersion: z.string().trim().max(64).optional(),
});

export type RegisterDeviceInput = z.infer<typeof registerDeviceSchema>;
