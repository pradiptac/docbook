import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "../settings/service";
import { AuthorizationError } from "../authz/permissions";

/** Built-in values used until an admin saves Settings → Health Q&A and newsletter. */
export const COMMUNITY_DEFAULTS = {
  questionsEnabled: true,
  /** Questions one patient can ask in 24 hours. */
  questionsDailyLimit: 3,
  digestEnabled: true,
  /** Day of the month (IST) the patient digest goes out, from 9 am. */
  digestDay: 1,
} as const;

export type CommunityConfig = {
  questionsEnabled: boolean;
  questionsDailyLimit: number;
  digestEnabled: boolean;
  digestDay: number;
};

function intSetting(raw: string | null, fallback: number, min: number, max: number): number {
  if (raw == null || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

export async function getCommunityConfig(db: PrismaClient): Promise<CommunityConfig> {
  const [enabled, limit, digest, day] = await Promise.all([
    getSystemSetting(db, "community.questions_enabled"),
    getSystemSetting(db, "community.questions_daily_limit"),
    getSystemSetting(db, "community.digest_enabled"),
    getSystemSetting(db, "community.digest_day"),
  ]);
  const d = COMMUNITY_DEFAULTS;
  return {
    questionsEnabled: enabled.value == null ? d.questionsEnabled : enabled.value !== "false",
    questionsDailyLimit: intSetting(limit.value, d.questionsDailyLimit, 1, 20),
    digestEnabled: digest.value == null ? d.digestEnabled : digest.value !== "false",
    digestDay: intSetting(day.value, d.digestDay, 1, 28),
  };
}

export function fail(code: string, message: string, status: number): never {
  throw new AuthorizationError(code, message, status);
}

type SafeParser<T> = {
  safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string }> } };
};

export function parseInput<T>(schema: SafeParser<T>, raw: unknown): T {
  const r = schema.safeParse(raw ?? {});
  if (!r.success) fail("VALIDATION_ERROR", r.error.issues[0]?.message ?? "Check the form.", 400);
  return r.data;
}

/** URL-safe slug from any title; non-Latin titles fall back to `fallback`. */
export function slugifyTitle(title: string, fallback: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/g, "");
  return base || fallback;
}

/** Short random suffix that keeps slugs unique without exposing ids. */
export function slugSuffix(): string {
  return Math.random().toString(36).slice(2, 8).padEnd(6, "0");
}

export const doctorName = (d: { displayName: string | null; user: { name: string } }) =>
  d.displayName?.trim() || d.user.name;

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}
