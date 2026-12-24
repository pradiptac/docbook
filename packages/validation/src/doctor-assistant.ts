import { z } from "zod";

export const assistantPermissionSchema = z.enum(["queue", "booking", "schedule", "patients", "intake"]);

export const inviteAssistantSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  name: z.string().trim().max(80).optional(),
  permissions: z.array(assistantPermissionSchema).min(1, "Choose at least one thing your assistant can do.").max(4),
});

export const updateAssistantSchema = z.object({
  permissions: z.array(assistantPermissionSchema).min(1).max(4),
});

export const acceptAssistantInviteSchema = z.object({
  token: z.string().trim().regex(/^[a-f0-9]{48}$/, "Invalid invitation link."),
});

export type InviteAssistantInput = z.infer<typeof inviteAssistantSchema>;

const reading = (min: number, max: number) =>
  z.union([z.number(), z.string().trim()]).optional().nullable().transform((v, ctx) => {
    if (v === undefined || v === null || v === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < min || n > max) {
      ctx.addIssue({ code: "custom", message: `Enter a number between ${min} and ${max}.` });
      return z.NEVER;
    }
    return n;
  });

/** Blood pressure, pulse and weight taken by the doctor, assistant or clinic desk. */
export const careVitalsSchema = z
  .object({
    takenAt: z.string().datetime({ offset: true }).optional().nullable(),
    systolic: reading(40, 260),
    diastolic: reading(20, 180),
    pulse: reading(20, 250),
    weightKg: reading(1, 350),
    note: z.string().trim().max(200).optional().nullable(),
  })
  .refine((v) => v.systolic != null || v.diastolic != null || v.pulse != null || v.weightKg != null, {
    message: "Enter at least one reading.",
  })
  .refine((v) => (v.systolic == null) === (v.diastolic == null), {
    message: "Enter both blood pressure numbers, e.g. 120 / 80.",
    path: ["diastolic"],
  });
export type CareVitalsBody = z.infer<typeof careVitalsSchema>;
