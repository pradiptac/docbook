import { z } from "zod";

/** Profile FAQs shown on a doctor's public page; more than this is refused. */
export const MAX_PROFILE_FAQS = 5;

const year = z.number().int().min(1950).max(2100);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const doctorEducationEntrySchema = z
  .object({
    degree: z.string().trim().min(2).max(120),
    institution: z.string().trim().min(2).max(200),
    startYear: year.optional().nullable(),
    endYear: year.optional().nullable(),
  })
  .refine((e) => e.startYear == null || e.endYear == null || e.endYear >= e.startYear, {
    message: "End year can't be before the start year.",
    path: ["endYear"],
  });

export const doctorExperienceEntrySchema = z
  .object({
    role: z.string().trim().min(2).max(120),
    organisation: z.string().trim().min(2).max(200),
    city: optionalText(80),
    startYear: year,
    /** Null or missing means "present". */
    endYear: year.optional().nullable(),
  })
  .refine((e) => e.endYear == null || e.endYear >= e.startYear, {
    message: "End year can't be before the start year.",
    path: ["endYear"],
  });

export const doctorAwardEntrySchema = z.object({
  title: z.string().trim().min(2).max(160),
  awardedBy: optionalText(160),
  year: year.optional().nullable(),
});

export const doctorProfileFaqSchema = z.object({
  question: z.string().trim().min(5).max(200),
  answer: z.string().trim().min(5).max(1000),
});

/** Whole "profile details" form: each list replaces what is stored. */
export const doctorProfileExtrasSchema = z.object({
  educations: z.array(doctorEducationEntrySchema).max(10).default([]),
  experiences: z.array(doctorExperienceEntrySchema).max(15).default([]),
  memberships: z.array(z.string().trim().min(2).max(160)).max(10).default([]),
  awards: z.array(doctorAwardEntrySchema).max(10).default([]),
  faqs: z
    .array(doctorProfileFaqSchema)
    .max(MAX_PROFILE_FAQS, { message: `Add up to ${MAX_PROFILE_FAQS} questions.` })
    .default([]),
});

export type DoctorProfileExtrasInput = z.infer<typeof doctorProfileExtrasSchema>;

const keyword = z.string().trim().toLowerCase().min(2).max(60);

export const healthConcernKindSchema = z.enum(["PROBLEM", "BODY_AREA"]);

export const healthConcernCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  hindiName: optionalText(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80)
    .optional(),
  kind: healthConcernKindSchema.default("PROBLEM"),
  keywords: z.array(keyword).max(40).default([]),
  icon: optionalText(40),
  specialityId: z.string().trim().min(1),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  isActive: z.boolean().optional(),
});

export const healthConcernUpdateSchema = healthConcernCreateSchema
  .omit({ kind: true, keywords: true })
  .partial()
  .extend({
    kind: healthConcernKindSchema.optional(),
    keywords: z.array(keyword).max(40).optional(),
  });

export type HealthConcernCreateInput = z.infer<typeof healthConcernCreateSchema>;
export type HealthConcernUpdateInput = z.infer<typeof healthConcernUpdateSchema>;
