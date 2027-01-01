import { z } from "zod";
import { optionalPhoneSchema, phoneNumberSchema } from "./phone";

export const newPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128)
  .regex(/[A-Za-z]/, "Password must include a letter.")
  .regex(/[0-9]/, "Password must include a number.");

export const registerBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255),
  password: newPasswordSchema,
  phone: optionalPhoneSchema,
  /** Codes from POST /auth/register/code; needed for each one it says it sent. */
  emailCode: z.string().trim().max(8).optional(),
  phoneCode: z.string().trim().max(8).optional(),
  /** Invite code from a friend's refer-and-earn link. */
  referralCode: z
    .string()
    .trim()
    .max(16)
    .optional()
    .nullable()
    .transform((v) => (v ? v.toUpperCase() : null)),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;

export const loginBodySchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export type LoginBody = z.infer<typeof loginBodySchema>;

export const requestOtpSchema = z.object({
  phone: phoneNumberSchema,
  purpose: z.enum(["login", "register"]).optional().default("login"),
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;

export const verifyOtpSchema = z.object({
  phone: phoneNumberSchema,
  code: z.string().trim().min(4).max(8),
  purpose: z.enum(["login", "register"]).optional().default("login"),
  name: z.string().trim().min(1).max(120).optional(),
});

export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

export const inviteStaffSchema = z.object({
  email: z.string().trim().email().max(255),
  role: z.enum(["STAFF", "OWNER"]).optional().default("STAFF"),
  expiresInDays: z.number().int().min(1).max(30).optional(),
});

export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;

export const acceptStaffInviteSchema = z.object({
  token: z.string().trim().min(16).max(128),
});

export type AcceptStaffInviteInput = z.infer<typeof acceptStaffInviteSchema>;

export const visitNoteSchema = z.object({
  chiefComplaint: z.string().trim().max(2000).optional(),
  examination: z.string().trim().max(4000).optional(),
  assessment: z.string().trim().max(4000).optional(),
  plan: z.string().trim().max(4000).optional(),
  vitalsJson: z.record(z.string(), z.unknown()).optional(),
});

export type VisitNoteInput = z.infer<typeof visitNoteSchema>;

export const brandingSchema = z.object({
  brandPrimaryColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .nullable()
    .optional(),
  brandAccentColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .nullable()
    .optional(),
});

/** @deprecated use brandingSchema */
export const clinicBrandingSchema = brandingSchema;

export type BrandingInput = z.infer<typeof brandingSchema>;
export type ClinicBrandingInput = BrandingInput;
