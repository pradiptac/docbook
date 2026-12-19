import { z } from "zod";

/* ---------------- Emergency words ---------------- */

/**
 * Words that mean "get help now", in English, Hinglish and Hindi. Matching is
 * on lower-cased text with punctuation folded to spaces, so "Can't breathe!!"
 * and "cant breathe" both match.
 */
const EMERGENCY_WORDS = [
  "chest pain",
  "pain in my chest",
  "heart attack",
  "can t breathe",
  "cant breathe",
  "cannot breathe",
  "can not breathe",
  "unable to breathe",
  "not breathing",
  "difficulty breathing",
  "trouble breathing",
  "choking",
  "unconscious",
  "not waking up",
  "fainted",
  "collapsed",
  "seizure",
  "fits",
  "stroke",
  "face drooping",
  "heavy bleeding",
  "bleeding a lot",
  "vomiting blood",
  "blood in vomit",
  "poisoning",
  "swallowed poison",
  "overdose",
  "snake bite",
  "severe burn",
  "seene mein dard",
  "seene me dard",
  "saans nahi",
  "saans lene mein",
  "behosh",
  "सीने में दर्द",
  "छाती में दर्द",
  "सांस नहीं",
  "साँस नहीं",
  "सांस लेने में",
  "बेहोश",
  "ज़हर",
  "जहर",
];

/** Self-harm words: also show a mental-health helpline. */
const SELF_HARM_WORDS = [
  "suicide",
  "suicidal",
  "kill myself",
  "killing myself",
  "end my life",
  "ending my life",
  "take my life",
  "want to die",
  "wish i was dead",
  "self harm",
  "self-harm",
  "hurt myself",
  "cut myself",
  "no reason to live",
  "aatmahatya",
  "atmahatya",
  "khudkushi",
  "marna chahta",
  "marna chahti",
  "आत्महत्या",
  "खुदकुशी",
  "मरना चाहता",
  "मरना चाहती",
];

function fold(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[’'`]/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()} `;
}

function hasWord(haystack: string, words: string[]): boolean {
  return words.some((w) => haystack.includes(` ${fold(w).trim()} `));
}

export type EmergencyCheck = { emergency: boolean; selfHarm: boolean };

/** Emergency and self-harm words in a question (any field). Pure; safe in the browser. */
export function detectEmergencyText(...parts: Array<string | null | undefined>): EmergencyCheck {
  const text = fold(parts.filter(Boolean).join(" \n "));
  const selfHarm = hasWord(text, SELF_HARM_WORDS);
  return { emergency: selfHarm || hasWord(text, EMERGENCY_WORDS), selfHarm };
}

/** National emergency number and the government's free mental-health line. */
export const EMERGENCY_NUMBER = "112";
export const MENTAL_HEALTH_HELPLINE = "14416";

/* ---------------- Health Q&A ---------------- */

export const QUESTION_GENDERS = ["female", "male", "other", "undisclosed"] as const;
export type QuestionGender = (typeof QUESTION_GENDERS)[number];

export const QUESTION_TITLE_MAX = 150;
export const QUESTION_DETAILS_MAX = 3000;
export const ANSWER_MAX = 5000;

const optionalId = z
  .string()
  .trim()
  .max(64)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const askQuestionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(10, "Write a short title of at least 10 characters.")
    .max(QUESTION_TITLE_MAX, `Keep the title under ${QUESTION_TITLE_MAX} characters.`),
  details: z
    .string()
    .trim()
    .min(30, "Add a few more details (at least 30 characters).")
    .max(QUESTION_DETAILS_MAX),
  ageYears: z.number().int().min(0, "Enter an age from 0 to 120.").max(120, "Enter an age from 0 to 120.").nullable().optional(),
  gender: z.enum(QUESTION_GENDERS).default("undisclosed"),
  forSelf: z.boolean().default(true),
  anonymous: z.boolean().default(false),
  specialityId: z.string().trim().min(1, "Choose a speciality.").max(64),
  concernId: optionalId,
});

export type AskQuestionInput = z.infer<typeof askQuestionSchema>;

export const answerQuestionSchema = z.object({
  body: z
    .string()
    .trim()
    .min(40, "Write a helpful answer of at least 40 characters.")
    .max(ANSWER_MAX),
});

export type AnswerQuestionInput = z.infer<typeof answerQuestionSchema>;

export const QUESTION_MODERATION_ACTIONS = ["approve", "reject", "restore"] as const;
export type QuestionModerationAction = (typeof QUESTION_MODERATION_ACTIONS)[number];

/** Admin moderation: a status action and/or edits to the text and speciality. */
export const moderateQuestionSchema = z
  .object({
    action: z.enum(QUESTION_MODERATION_ACTIONS).optional(),
    reason: z.string().trim().max(300).optional().nullable(),
    title: z.string().trim().min(10).max(QUESTION_TITLE_MAX).optional(),
    details: z.string().trim().min(30).max(QUESTION_DETAILS_MAX).optional(),
    specialityId: z.string().trim().min(1).max(64).optional(),
    concernId: optionalId,
  })
  .refine((v) => v.action || v.title || v.details || v.specialityId || v.concernId !== undefined, {
    message: "Nothing to change.",
  });

export type ModerateQuestionInput = z.infer<typeof moderateQuestionSchema>;

export const moderateAnswerSchema = z.object({ status: z.enum(["PUBLISHED", "HIDDEN"]) });

export const HEALTH_QUESTION_STATUSES = ["PENDING", "APPROVED", "ANSWERED", "REJECTED"] as const;

export const publicQuestionQuerySchema = z.object({
  speciality: z.string().trim().max(120).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

/* ---------------- Health articles ---------------- */

export const ARTICLE_AGE_GROUPS = ["all", "children", "teens", "adults", "seniors", "women"] as const;
export type ArticleAgeGroup = (typeof ARTICLE_AGE_GROUPS)[number];

export const HEALTH_ARTICLE_STATUSES = ["DRAFT", "SUBMITTED", "CHANGES_REQUESTED", "PUBLISHED", "ARCHIVED"] as const;

const coverUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https:\/\/|\/api\/v1\/)/.test(v), "Use an uploaded image.")
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

/** Article fields a doctor (or editor) writes. */
export const articleDraftSchema = z.object({
  title: z.string().trim().min(10, "Write a title of at least 10 characters.").max(140),
  summary: z.string().trim().min(30, "Write a one or two line summary (at least 30 characters).").max(300),
  bodyHtml: z.string().max(200_000),
  coverImageUrl: coverUrl,
  coverAlt: z
    .string()
    .trim()
    .max(200)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  specialityId: optionalId,
  ageGroups: z.array(z.enum(ARTICLE_AGE_GROUPS)).max(6).default([]),
  /** Health concern slugs. */
  topics: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
});

export type ArticleDraftInput = z.infer<typeof articleDraftSchema>;

/** Editor-only fields on top of the draft. */
export const articleEditorSchema = articleDraftSchema.extend({
  reviewerDoctorId: optionalId,
  authorDoctorId: optionalId,
});

export type ArticleEditorInput = z.infer<typeof articleEditorSchema>;

export const ARTICLE_EDITOR_ACTIONS = ["publish", "request_changes", "archive", "unpublish"] as const;

export const articleDecisionSchema = z.object({
  action: z.enum(ARTICLE_EDITOR_ACTIONS),
  note: z.string().trim().max(1000).optional().nullable(),
  reviewerDoctorId: optionalId,
});

export type ArticleDecisionInput = z.infer<typeof articleDecisionSchema>;

export const publicArticleQuerySchema = z.object({
  speciality: z.string().trim().max(120).optional(),
  age: z.enum(ARTICLE_AGE_GROUPS).optional(),
  topic: z.string().trim().max(120).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

/** Guest article proposal from the public form (becomes a support ticket). */
export const articleProposalSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.string().trim().email("Enter a valid email.").max(254),
  credentials: z.string().trim().min(2, "Add your qualification or role.").max(120),
  specialityId: optionalId,
  title: z.string().trim().min(10, "Write a working title of at least 10 characters.").max(140),
  outline: z.string().trim().min(50, "Describe the article in at least 50 characters.").max(3000),
  /** Honeypot: real people leave it empty. */
  website: z.string().max(200).optional(),
});

export type ArticleProposalInput = z.infer<typeof articleProposalSchema>;

/* ---------------- Newsletter ---------------- */

export const newsletterSubscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email.").max(254),
  digest: z.boolean().default(true),
  productUpdates: z.boolean().default(false),
  website: z.string().max(200).optional(),
});

export type NewsletterSubscribeInput = z.infer<typeof newsletterSubscribeSchema>;

export const newsletterTokenSchema = z.object({ token: z.string().trim().min(10).max(400) });

export const productUpdateSchema = z.object({
  subject: z.string().trim().min(5, "Write a subject.").max(140),
  body: z.string().trim().min(30, "Write the update (at least 30 characters).").max(20_000),
});

export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
