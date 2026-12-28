import { z } from "zod";

export const PRIVACY_REASON_MAX = 500;

/** What a Super Admin does with a privacy request. Erasing needs the typed word. */
export const privacyRequestActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prepare") }),
  z.object({
    action: z.literal("decline"),
    /** Shown to the person on their privacy page. */
    reason: z
      .string()
      .trim()
      .min(
        10,
        "Write a reason the person can understand (at least 10 characters).",
      )
      .max(
        PRIVACY_REASON_MAX,
        `Keep the reason under ${PRIVACY_REASON_MAX} characters.`,
      ),
  }),
  z.object({
    action: z.literal("erase"),
    confirm: z.literal("ERASE", { error: "Type ERASE to confirm." }),
  }),
]);
