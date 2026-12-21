/**
 * Pure helpers for insurers, patient policies and "accepts your policy"
 * matching. No database access here, so these are easy to unit test.
 */

export type InsurerKindName = "insurer" | "tpa" | "government";

export const INSURER_KIND_LABEL: Record<InsurerKindName, string> = {
  insurer: "Insurers",
  tpa: "TPAs",
  government: "Government schemes",
};

/** Default master list, seeded once when the table is empty. */
export const DEFAULT_INSURERS: ReadonlyArray<{ name: string; kind: InsurerKindName }> = [
  { name: "Star Health", kind: "insurer" },
  { name: "HDFC ERGO", kind: "insurer" },
  { name: "ICICI Lombard", kind: "insurer" },
  { name: "Niva Bupa", kind: "insurer" },
  { name: "Care Health", kind: "insurer" },
  { name: "Aditya Birla Health", kind: "insurer" },
  { name: "Bajaj Allianz", kind: "insurer" },
  { name: "Tata AIG", kind: "insurer" },
  { name: "New India Assurance", kind: "insurer" },
  { name: "United India", kind: "insurer" },
  { name: "Oriental Insurance", kind: "insurer" },
  { name: "National Insurance", kind: "insurer" },
  { name: "SBI General", kind: "insurer" },
  { name: "Reliance General", kind: "insurer" },
  { name: "ManipalCigna", kind: "insurer" },
  { name: "Medi Assist", kind: "tpa" },
  { name: "Paramount Health", kind: "tpa" },
  { name: "MD India", kind: "tpa" },
  { name: "Vidal Health", kind: "tpa" },
  { name: "Raksha Health", kind: "tpa" },
  { name: "Health India", kind: "tpa" },
  { name: "Ayushman Bharat PM-JAY", kind: "government" },
  { name: "CGHS", kind: "government" },
  { name: "ECHS", kind: "government" },
  { name: "ESIC", kind: "government" },
];

export function slugifyInsurer(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Uppercase, single spaces; keeps "/" and "-". */
export function normalizePolicyNumber(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toUpperCase();
}

export type PolicyInput = {
  policyNumber?: string | null;
  holderName?: string | null;
  validUntil?: string | null;
};

export type PolicyCheck = { ok: true } | { ok: false; field: keyof PolicyInput; message: string };

/**
 * Checks a policy before it is saved. `requireNumber` is false on edit when
 * the saved number is kept.
 */
export function validatePolicyInput(
  input: PolicyInput,
  opts: { requireNumber: boolean; now?: Date },
): PolicyCheck {
  const number = input.policyNumber == null ? "" : normalizePolicyNumber(input.policyNumber);
  if (opts.requireNumber || number) {
    if (!/^[A-Z0-9][A-Z0-9 /-]{2,38}[A-Z0-9]$/.test(number)) {
      return { ok: false, field: "policyNumber", message: "Enter a valid policy number (4 to 40 letters or digits)." };
    }
    if (!/\d/.test(number)) {
      return { ok: false, field: "policyNumber", message: "A policy number has at least one digit." };
    }
  }
  if (input.holderName != null && input.holderName.trim().length < 2) {
    return { ok: false, field: "holderName", message: "Enter the policy holder's name." };
  }
  if (input.validUntil) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.validUntil);
    if (!m) return { ok: false, field: "validUntil", message: "Use a valid date." };
    const d = new Date(`${input.validUntil}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== input.validUntil) {
      return { ok: false, field: "validUntil", message: "Use a valid date." };
    }
    const now = opts.now ?? new Date();
    const fiveYearsAgo = Date.UTC(now.getUTCFullYear() - 5, 0, 1);
    if (d.getTime() < fiveYearsAgo || Number(m[1]) > now.getUTCFullYear() + 30) {
      return { ok: false, field: "validUntil", message: "Check the valid-until date." };
    }
  }
  return { ok: true };
}

/** A policy is usable when it has no end date or ends today or later (UTC date). */
export function isPolicyCurrent(validUntil: Date | null | undefined, now = new Date()): boolean {
  if (!validUntil) return true;
  return validUntil.toISOString().slice(0, 10) >= now.toISOString().slice(0, 10);
}

/** Doctor's own list plus the lists of the clinics they actively work with. */
export function mergeAcceptedInsurerIds(
  doctorIds: readonly string[] | null | undefined,
  clinicIdLists: ReadonlyArray<readonly string[] | null | undefined> = [],
): string[] {
  const out = new Set<string>();
  for (const id of doctorIds ?? []) if (id) out.add(id);
  for (const list of clinicIdLists) for (const id of list ?? []) if (id) out.add(id);
  return [...out];
}

/**
 * First current policy whose insurer is accepted, or null. Policies are
 * checked in the given order so callers can put "self" first.
 */
export function findAcceptedPolicy<P extends { providerId: string; validUntil?: Date | null }>(
  policies: readonly P[],
  acceptedIds: readonly string[],
  now = new Date(),
): P | null {
  if (!acceptedIds.length) return null;
  const accepted = new Set(acceptedIds);
  return policies.find((p) => accepted.has(p.providerId) && isPolicyCurrent(p.validUntil, now)) ?? null;
}

/** Keep only known ids, without duplicates, in a stable order. */
export function sanitizeInsurerIds(ids: readonly string[], knownIds: readonly string[]): string[] {
  const known = new Set(knownIds);
  return [...new Set(ids.map((s) => s.trim()).filter((id) => known.has(id)))];
}

/** "Star Health, Niva Bupa" chips: first `max`, then the remainder count. */
export function chipsWithOverflow<T>(items: readonly T[], max = 8): { shown: T[]; more: number } {
  return { shown: items.slice(0, max), more: Math.max(0, items.length - max) };
}
