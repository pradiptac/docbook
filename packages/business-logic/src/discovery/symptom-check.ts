/**
 * "Check what you need": a calm, guided way to pick the right kind of doctor.
 * Pure functions only (no database), so the rules are easy to test. This is
 * not a diagnosis: it only points people to a speciality or to urgent care.
 */
import { matchHealthConcern, normalizeConcernText, specialistNoun, type ConcernLike } from "./health-concerns";

export type CheckWho = "self" | "child" | "elder";
export type CheckSince = "under_2_days" | "2_to_7_days" | "over_a_week" | "months";

export const CHECK_WHO_OPTIONS: ReadonlyArray<{ value: CheckWho; label: string }> = [
  { value: "self", label: "Me (adult)" },
  { value: "child", label: "A child" },
  { value: "elder", label: "An older person (60+)" },
];

export const CHECK_SINCE_OPTIONS: ReadonlyArray<{ value: CheckSince; label: string }> = [
  { value: "under_2_days", label: "Under 2 days" },
  { value: "2_to_7_days", label: "2 to 7 days" },
  { value: "over_a_week", label: "More than a week" },
  { value: "months", label: "Months" },
];

export type RedFlagId =
  | "chest_pain"
  | "breathing"
  | "fainting"
  | "stroke_signs"
  | "severe_bleeding"
  | "baby_fever"
  | "self_harm";

export type RedFlag = { id: RedFlagId; label: string; onlyFor?: CheckWho };

export const RED_FLAGS: readonly RedFlag[] = [
  { id: "chest_pain", label: "Chest pain or pressure" },
  { id: "breathing", label: "Trouble breathing" },
  { id: "fainting", label: "Fainting or passing out" },
  { id: "stroke_signs", label: "Sudden weakness or numbness of the face, arm or leg" },
  { id: "severe_bleeding", label: "Severe bleeding" },
  { id: "baby_fever", label: "High fever in a baby under 3 months", onlyFor: "child" },
  { id: "self_harm", label: "Thoughts of harming yourself" },
];

/** Warning signs to ask about for this person. */
export function redFlagsFor(who: CheckWho): RedFlag[] {
  return RED_FLAGS.filter((f) => !f.onlyFor || f.onlyFor === who);
}

export type RedFlagAnswers = Partial<Record<RedFlagId, boolean>>;

export type RedFlagOutcome = {
  /** Any warning sign answered yes: stop and point to urgent care. */
  urgent: boolean;
  /** Show the mental-health helpline (Tele-MANAS) as well. */
  selfHarm: boolean;
  flagged: RedFlagId[];
};

export function evaluateRedFlags(answers: RedFlagAnswers): RedFlagOutcome {
  const flagged = (Object.keys(answers) as RedFlagId[]).filter((k) => answers[k] === true);
  return { urgent: flagged.length > 0, selfHarm: flagged.includes("self_harm"), flagged };
}

/** Emergency numbers in India. */
export const EMERGENCY_NUMBER = "112";
export const TELE_MANAS_NUMBER = "14416";

const PAEDIATRIC_SLUGS = ["pediatrics", "paediatrics"];
const GENERAL_SLUGS = ["general-physician", "general-medicine", "family-medicine", "internal-medicine"];
/** Children still see these specialists directly (a child with tooth pain sees a dentist). */
const CHILD_DIRECT_SLUGS = ["dentistry", "ophthalmology", "psychiatry", "psychology"];

export type SpecialityRef = { slug: string; name: string };

/**
 * Concern for free text: whole-word match first (shared with search), then a
 * gentle partial match on keywords of 4+ letters ("stomac" → stomach pain).
 */
export function matchConcernText<T extends ConcernLike>(text: string, concerns: readonly T[]): T | null {
  const exact = matchHealthConcern(text, concerns);
  if (exact) return exact;
  const words = normalizeConcernText(text)
    .split(" ")
    .filter((w) => w.length >= 4);
  if (!words.length) return null;
  let best: { c: T; score: number } | null = null;
  for (const c of concerns) {
    const phrases = [c.name, c.hindiName ?? "", ...c.keywords].map(normalizeConcernText).filter(Boolean);
    let score = 0;
    for (const w of words) {
      if (phrases.some((p) => p.split(" ").some((pw) => pw.length >= 4 && (pw.startsWith(w) || w.startsWith(pw))))) {
        score += 1;
      }
    }
    if (score && (!best || score > best.score || (score === best.score && c.sortOrder < best.c.sortOrder))) {
      best = { c, score };
    }
  }
  return best?.c ?? null;
}

/** Typeahead filter for the concern list (name, Hindi name, keywords). */
export function filterConcerns<T extends ConcernLike>(query: string, concerns: readonly T[], limit = 50): T[] {
  const q = normalizeConcernText(query);
  if (!q) return concerns.slice(0, limit);
  return concerns
    .filter((c) =>
      [c.name, c.hindiName ?? "", ...c.keywords].some((p) => normalizeConcernText(p).includes(q)),
    )
    .slice(0, limit);
}

export type CheckInput = {
  concern: ConcernLike | null;
  who: CheckWho;
  since: CheckSince;
  redFlags: RedFlagAnswers;
  /** Active specialities on the platform. */
  specialities: readonly SpecialityRef[];
};

export type CheckResult =
  | { kind: "urgent"; selfHarm: boolean; flagged: RedFlagId[] }
  | {
      kind: "recommend";
      speciality: SpecialityRef;
      reason: string;
      /** Suggest a prompt in-person visit rather than waiting. */
      seeSoon: boolean;
      /** Online consult is a reasonable first step. */
      onlineOk: boolean;
    };

function findSpeciality(slugs: readonly string[], specialities: readonly SpecialityRef[]): SpecialityRef | null {
  for (const slug of slugs) {
    const hit = specialities.find((s) => s.slug === slug);
    if (hit) return hit;
  }
  return null;
}

function lower(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function upper(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Dentists", "Child specialists", "Cardiologists". */
function doctorsOf(s: SpecialityRef): string {
  return upper(specialistNoun(s.slug, s.name));
}

/**
 * Red flags first (any yes stops the flow). Then: children go to paediatrics
 * when it exists (except a few direct specialists); older people with a
 * general problem, or anyone without a matched problem, go to a general
 * physician; otherwise the concern's own speciality.
 */
export function recommendSpeciality(input: CheckInput): CheckResult {
  const flags = evaluateRedFlags(input.redFlags);
  if (flags.urgent) return { kind: "urgent", selfHarm: flags.selfHarm, flagged: flags.flagged };

  const general = findSpeciality(GENERAL_SLUGS, input.specialities) ?? { slug: "general-physician", name: "General Physician" };
  const concernSpec = input.concern
    ? (input.specialities.find((s) => s.slug === input.concern!.speciality.slug) ?? input.concern.speciality)
    : null;
  const what = input.concern ? lower(input.concern.name) : "this";

  let speciality: SpecialityRef;
  let reason: string;

  if (input.who === "child") {
    const paeds = findSpeciality(PAEDIATRIC_SLUGS, input.specialities);
    if (concernSpec && CHILD_DIRECT_SLUGS.includes(concernSpec.slug)) {
      speciality = concernSpec;
      reason = `${doctorsOf(concernSpec)} see children for ${what} too.`;
    } else if (paeds) {
      speciality = paeds;
      reason = `A child specialist is the best first stop for ${what} in children.`;
    } else {
      speciality = concernSpec ?? general;
      reason = concernSpec
        ? `${doctorsOf(concernSpec)} usually look after ${what}.`
        : "A general physician can check this and guide you to a specialist if needed.";
    }
  } else if (!concernSpec) {
    speciality = general;
    reason = "A general physician can check this and guide you to a specialist if needed.";
  } else if (input.who === "elder" && GENERAL_SLUGS.includes(concernSpec.slug)) {
    speciality = general;
    reason = `A general physician can look at ${what} alongside any other health conditions.`;
  } else {
    speciality = concernSpec;
    reason = `${doctorsOf(concernSpec)} usually look after ${what}.`;
  }

  const seeSoon = input.since === "months" || input.since === "over_a_week" || input.who === "elder";
  if (input.since === "months") reason += " Problems that have lasted months are best reviewed in person.";
  else if (input.since === "over_a_week") reason += " As it has lasted over a week, it is worth booking soon.";

  const onlineOk = input.since === "under_2_days" || input.since === "2_to_7_days";
  return { kind: "recommend", speciality, reason, seeSoon, onlineOk };
}

/** /search link for the recommended speciality, with the visitor's city when known. */
export function checkSearchHref(specialitySlug: string, city?: string | null, concernSlug?: string | null): string {
  const params = new URLSearchParams({ speciality: specialitySlug });
  if (concernSlug) params.set("concern", concernSlug);
  const c = city?.trim();
  if (c) params.set("city", c.slice(0, 80));
  return `/search?${params.toString()}`;
}
