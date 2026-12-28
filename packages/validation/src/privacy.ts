import { z } from "zod";

/** What a Super Admin does with a privacy request. Erasing needs the typed word. */
export const privacyRequestActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prepare") }),
  z.object({
    action: z.literal("erase"),
    confirm: z.literal("ERASE", { error: "Type ERASE to confirm." }),
  }),
]);
