import type { RxSnapshot, RxSnapshotItem } from "./esign";
import { daysFromDuration } from "../engagement/medicines";

/**
 * Plan H2: a picture dose chart. Each medicine becomes a row with a picture of
 * its form, how much to take in the morning, afternoon, evening and night,
 * the food timing, and how many days, so it can be printed with tick boxes.
 */

export const DOSE_SLOTS = ["morning", "afternoon", "evening", "night"] as const;
export type DoseSlotKey = (typeof DOSE_SLOTS)[number];
export type DoseForm =
  | "tablet"
  | "capsule"
  | "liquid"
  | "drops"
  | "injection"
  | "inhaler"
  | "cream"
  | "sachet"
  | "other";

export type DoseChartRow = {
  name: string;
  generic: string | null;
  form: DoseForm;
  strength: string;
  /** What to take at each time of day; null = nothing then. */
  amounts: Record<DoseSlotKey, string | null>;
  whenNeeded: boolean;
  weekly: boolean;
  /** The frequency as written, shown when it could not be read into times of day. */
  unread: string | null;
  timing: string | null;
  days: number | null;
  instructions: string | null;
};

export type DoseChart = {
  patientName: string;
  doctorName: string;
  visitDate: string;
  rxNumber: string | null;
  rows: DoseChartRow[];
  /** Tick-box columns to print (the longest course, 3 to 14 days; 7 when ongoing). */
  gridDays: number;
};

const FORM_WORDS: Array<[DoseForm, RegExp]> = [
  ["capsule", /\b(cap|caps|capsules?)\b/i],
  [
    "liquid",
    /\b(syp|syr|syrup|suspension|susp|liquid|solution|oral solution|mixture|elixir|tonic)\b/i,
  ],
  ["drops", /\b(drops?|eye drops?|ear drops?|nasal drops?)\b/i],
  ["injection", /\b(inj|injection|vial|ampoule|amp)\b/i],
  ["inhaler", /\b(inhaler|rotacap|respule|nebul\w*|puffs?|spray|mdi)\b/i],
  ["cream", /\b(cream|gel|ointment|oint|lotion|balm)\b/i],
  ["sachet", /\b(sachet|powder|granules)\b/i],
  ["tablet", /\b(tab|tabs|tablets?|chewable|dt)\b/i],
];

/** The picture to show: from the form field, else from words in the medicine name. */
export function doseFormOf(
  form: string | null | undefined,
  name: string,
): DoseForm {
  for (const text of [form ?? "", name]) {
    for (const [kind, re] of FORM_WORDS) if (re.test(text)) return kind;
  }
  return form?.trim() ? "other" : "tablet";
}

function amountText(raw: string): string | null {
  const v = raw.trim();
  if (v === "0" || v === "") return null;
  if (v === "1/2" || v === "0.5" || v === "½") return "½";
  return v;
}

type Slots = {
  amounts: Record<DoseSlotKey, string | null>;
  whenNeeded: boolean;
  weekly: boolean;
  read: boolean;
};

/** OD/BD/TDS/QID/HS/SOS/weekly and "1-0-1" or "1-1-1-1" into times of day. */
export function slotsFromFrequency(frequency: string, perDose = "1"): Slots {
  const none: Record<DoseSlotKey, string | null> = {
    morning: null,
    afternoon: null,
    evening: null,
    night: null,
  };
  const f = frequency.trim().toLowerCase();
  const pattern =
    /^([\d.½/]+)\s*-\s*([\d.½/]+)\s*-\s*([\d.½/]+)(?:\s*-\s*([\d.½/]+))?$/.exec(
      f,
    );
  if (pattern) {
    const [, m = "0", a = "0", e = "0", n] = pattern;
    const at = (x: string) => (amountText(x) === "1" ? perDose : amountText(x));
    return n === undefined
      ? {
          amounts: {
            morning: at(m),
            afternoon: at(a),
            evening: null,
            night: at(e),
          },
          whenNeeded: false,
          weekly: false,
          read: true,
        }
      : {
          amounts: {
            morning: at(m),
            afternoon: at(a),
            evening: at(e),
            night: at(n),
          },
          whenNeeded: false,
          weekly: false,
          read: true,
        };
  }
  const set = (...keys: DoseSlotKey[]): Slots => ({
    amounts: { ...none, ...Object.fromEntries(keys.map((k) => [k, perDose])) },
    whenNeeded: false,
    weekly: false,
    read: true,
  });
  if (/\b(sos|prn|as needed|when needed|when required|if needed)\b/.test(f))
    return { amounts: none, whenNeeded: true, weekly: false, read: true };
  if (/\b(once a week|weekly|per week)\b/.test(f))
    return { amounts: none, whenNeeded: false, weekly: true, read: true };
  if (/\b(qid|four times|4 times)\b/.test(f))
    return set("morning", "afternoon", "evening", "night");
  if (/\b(tds|tid|thrice|three times|3 times)\b/.test(f))
    return set("morning", "afternoon", "night");
  if (/\b(bd|bid|twice|two times|2 times)\b/.test(f))
    return set("morning", "night");
  if (/\b(hs|bedtime|at night|night)\b/.test(f)) return set("night");
  if (/\b(od|once|daily|morning)\b/.test(f)) return set("morning");
  return { amounts: none, whenNeeded: false, weekly: false, read: false };
}

/** Per dose for liquids and drops ("5 ml", "2 drops"); for others the count from the frequency. */
function perDoseOf(item: RxSnapshotItem, form: DoseForm): string {
  if (form === "liquid" || form === "drops") {
    const m = /(\d+(?:\.\d+)?)\s*(ml|drops?)\b/i.exec(
      `${item.strength} ${item.instructions ?? ""}`,
    );
    if (m) return `${m[1]} ${m[2]!.toLowerCase()}`;
  }
  if (form === "inhaler") {
    const m = /(\d+)\s*puffs?\b/i.exec(
      `${item.strength} ${item.instructions ?? ""}`,
    );
    if (m) return `${m[1]} puff${m[1] === "1" ? "" : "s"}`;
  }
  return "1";
}

export function doseChartRow(item: RxSnapshotItem): DoseChartRow {
  const form = doseFormOf(item.form, item.medicineName);
  const s = slotsFromFrequency(item.frequency, perDoseOf(item, form));
  return {
    name: item.medicineName,
    generic: item.genericName,
    form,
    strength: item.strength,
    amounts: s.amounts,
    whenNeeded: s.whenNeeded,
    weekly: s.weekly,
    unread: s.read ? null : item.frequency,
    timing: item.timing,
    days: item.duration ? daysFromDuration(item.duration) : null,
    instructions: item.instructions,
  };
}

export function doseChartFrom(snapshot: RxSnapshot): DoseChart {
  const rows = snapshot.items.map(doseChartRow);
  const longest = Math.max(0, ...rows.map((r) => r.days ?? 0));
  return {
    patientName: snapshot.patient.name,
    doctorName: snapshot.doctor.name,
    visitDate: snapshot.visit.date,
    rxNumber: snapshot.rxNumber,
    rows,
    gridDays: longest ? Math.min(14, Math.max(3, longest)) : 7,
  };
}
