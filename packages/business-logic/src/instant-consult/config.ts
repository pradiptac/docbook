import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "../settings/service";
import { istMinuteOfDay } from "../engagement/dates";

const DAY_MS = 86_400_000;

/** Built-in values used until an admin saves Settings → Instant consult. */
export const INSTANT_CONSULT_DEFAULTS = {
  enabled: true,
  /** ₹399, the price when neither the concern nor the speciality has one. */
  defaultFeePaise: 39_900,
  /** Minutes a paid request waits for a doctor before the automatic refund. */
  acceptTimeoutMin: 10,
  /** Doctor's share of the price, in percent. */
  doctorSharePct: 80,
} as const;

/** An unpaid consult is released after this long, so the patient can start again. */
export const PENDING_PAYMENT_TTL_MS = 30 * 60_000;
/** Counts below this are not shown on doctor cards. */
export const BADGE_MIN_COUNT = 5;

export type InstantConsultConfig = {
  enabled: boolean;
  defaultFeePaise: number;
  acceptTimeoutMin: number;
  doctorSharePct: number;
};

function intSetting(raw: string | null, fallback: number, min: number, max: number): number {
  if (raw == null || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return fallback;
  return n;
}

/** Admin settings with built-in fallbacks (cached by the settings service). */
export async function getInstantConsultConfig(db: PrismaClient): Promise<InstantConsultConfig> {
  const [enabled, fee, timeout, share] = await Promise.all([
    getSystemSetting(db, "consult.enabled"),
    getSystemSetting(db, "consult.default_fee_paise"),
    getSystemSetting(db, "consult.accept_timeout_min"),
    getSystemSetting(db, "consult.doctor_share_pct"),
  ]);
  const d = INSTANT_CONSULT_DEFAULTS;
  return {
    enabled: enabled.value == null ? d.enabled : enabled.value !== "false",
    defaultFeePaise: intSetting(fee.value, d.defaultFeePaise, 0, 500_000_00),
    acceptTimeoutMin: intSetting(timeout.value, d.acceptTimeoutMin, 2, 60),
    doctorSharePct: intSetting(share.value, d.doctorSharePct, 0, 100),
  };
}

/** Price for a request: the concern's, else the speciality's, else the platform default. */
export function resolveInstantFee(input: {
  concernFeePaise?: number | null;
  specialityFeePaise?: number | null;
  defaultFeePaise: number;
}): number {
  return input.concernFeePaise ?? input.specialityFeePaise ?? input.defaultFeePaise;
}

/** Doctor and platform shares of a price. The doctor's share rounds down to whole paise. */
export function splitInstantFee(feePaise: number, doctorSharePct: number) {
  const pct = Math.min(100, Math.max(0, doctorSharePct));
  const doctorSharePaise = Math.floor((feePaise * pct) / 100);
  return { doctorSharePaise, platformFeePaise: feePaise - doctorSharePaise };
}

export type InstantAvailability = {
  instantConsultEnabled: boolean;
  instantOnlineUntil: Date | null;
  instantStartMin: number | null;
  instantEndMin: number | null;
};

/** Inside optional daily hours (IST); a window may wrap past midnight. */
export function withinInstantHours(d: Pick<InstantAvailability, "instantStartMin" | "instantEndMin">, now = new Date()) {
  const s = d.instantStartMin;
  const e = d.instantEndMin;
  if (s == null || e == null || s === e) return true;
  const m = istMinuteOfDay(now);
  return s < e ? m >= s && m < e : m >= s || m < e;
}

/** Opted in, switched online (not yet timed out) and inside their hours. */
export function isDoctorInstantOnline(d: InstantAvailability, now = new Date()): boolean {
  return (
    d.instantConsultEnabled &&
    d.instantOnlineUntil != null &&
    d.instantOnlineUntil.getTime() > now.getTime() &&
    withinInstantHours(d, now)
  );
}

/** End of the free follow-up window after a consult or visit ends; null when the doctor turned it off. */
export function followUpWindowEnd(endedAt: Date, freeDays: number): Date | null {
  if (!Number.isFinite(freeDays) || freeDays <= 0) return null;
  return new Date(endedAt.getTime() + Math.floor(freeDays) * DAY_MS);
}

export type ConsultRole = "patient" | "doctor" | "admin";

export type ConsultWriteReason =
  | "waiting_doctor"
  | "closed"
  | "follow_up_closed"
  | "read_only"
  | "not_paid"
  | null;

/**
 * Who may write now. Active: both sides. Completed: both sides while the free
 * follow-up window is open. Queued: the patient may add details for the doctor.
 * Admins read only.
 */
export function consultWriteState(
  c: { status: string; followUpUntil: Date | null },
  role: ConsultRole,
  now = new Date(),
): { canWrite: boolean; reason: ConsultWriteReason } {
  if (role === "admin") return { canWrite: false, reason: "read_only" };
  switch (c.status) {
    case "ACTIVE":
      return { canWrite: true, reason: null };
    case "QUEUED":
      return role === "patient" ? { canWrite: true, reason: null } : { canWrite: false, reason: "waiting_doctor" };
    case "PENDING_PAYMENT":
      return { canWrite: false, reason: "not_paid" };
    case "COMPLETED":
      return c.followUpUntil && c.followUpUntil.getTime() > now.getTime()
        ? { canWrite: true, reason: null }
        : { canWrite: false, reason: "follow_up_closed" };
    default:
      return { canWrite: false, reason: "closed" };
  }
}

/** Median of a list of numbers (0 when empty). */
export function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}
