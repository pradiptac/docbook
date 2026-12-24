/**
 * Prescription safety checks: allergies, the same medicine twice, two
 * medicines of one class, daily maximums, children's doses, and pregnancy or
 * breastfeeding. Our own starter rules from standard references (adult
 * maximums and common mg/kg doses), not a licensed drug database, so they
 * warn the doctor and never decide for them. Drug-drug interactions are not
 * covered.
 */
import { dosesPerDay } from "./prescription";

export type RxSafetyLevel = "stop" | "check" | "info";
export type RxSafetyKind =
  | "allergy"
  | "duplicate"
  | "class"
  | "pair"
  | "max-dose"
  | "child"
  | "child-dose"
  | "need-weight"
  | "pregnancy"
  | "breastfeeding";

export type RxSafetyWarning = {
  level: RxSafetyLevel;
  kind: RxSafetyKind;
  title: string;
  detail: string;
  /** 0-based indexes of the lines it is about. */
  lines: number[];
};

export type RxSafetyLine = {
  medicineName: string;
  /** Generic name(s), "A + B" for combinations. */
  genericName?: string | null;
  /** Strength, "650 mg", "400 mg + 325 mg" or "250 mg/5 ml". */
  dosage?: string | null;
  form?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instructions?: string | null;
  /** Brand names known for this medicine (from the medicine list), for allergy matching. */
  brands?: string[];
};

export type RxSafetyPatient = {
  ageYears: number | null;
  weightKg: number | null;
  sex?: string | null;
  /** "pregnant" | "breastfeeding" | null */
  pregnancy?: string | null;
  allergies: string[];
};

type Flag = ["avoid" | "caution", string];
type Rule = {
  cls?: string;
  /** Adult maximum per day, in mg (or IU when `unit` is IU). */
  maxDaily?: number;
  unit?: "mg" | "IU";
  pregnancy?: Flag;
  breastfeeding?: Flag;
  /** [years, level, why]: below this age. */
  minAge?: [number, "avoid" | "caution", string];
  /** Children: mg per kg per dose and per day. */
  child?: { doseMgKg?: number; dayMgKg?: number; usual?: string };
  /** Children's daily maximum by age: [[under this age, max mg/day], …]. */
  childMaxByAge?: [number, number][];
  /** Rules apply to creams, gels, eye drops too (default: by mouth or injection only). */
  topicalToo?: boolean;
};

const NSAID_PREG: Flag = [
  "avoid",
  "NSAIDs can harm the baby's kidneys and heart, especially from 20 weeks",
];
const STATIN_PREG: Flag = ["avoid", "statins are not used in pregnancy"];
const STATIN_BF: Flag = ["avoid", "statins are not used while breastfeeding"];
const RAS_PREG: Flag = [
  "avoid",
  "can harm the baby's kidneys (2nd and 3rd trimester)",
];
const FQ_CHILD: [number, "caution", string] = [
  18,
  "caution",
  "fluoroquinolones are not first choice under 18 (joint and tendon effects)",
];
const FQ_PREG: Flag = ["avoid", "fluoroquinolones are avoided in pregnancy"];
const FQ_BF: Flag = [
  "caution",
  "fluoroquinolones pass into breast milk; prefer another antibiotic",
];
const DIAB_PREG: Flag = [
  "caution",
  "insulin or metformin is usually preferred in pregnancy",
];

/** Keyed by lower-case generic name. */
export const RX_RULES: Record<string, Rule> = {
  paracetamol: {
    maxDaily: 4000,
    child: { doseMgKg: 15, dayMgKg: 60, usual: "10–15 mg/kg every 6 hours" },
  },
  ibuprofen: {
    cls: "NSAID",
    maxDaily: 2400,
    pregnancy: NSAID_PREG,
    minAge: [0.25, "avoid", "not for babies under 3 months"],
    child: { doseMgKg: 10, dayMgKg: 30, usual: "5–10 mg/kg every 6–8 hours" },
  },
  diclofenac: {
    cls: "NSAID",
    maxDaily: 150,
    pregnancy: NSAID_PREG,
    minAge: [12, "caution", "not usually given under 12"],
  },
  aceclofenac: {
    cls: "NSAID",
    maxDaily: 200,
    pregnancy: NSAID_PREG,
    minAge: [18, "caution", "not studied in children"],
  },
  "mefenamic acid": { cls: "NSAID", maxDaily: 1500, pregnancy: NSAID_PREG },
  naproxen: {
    cls: "NSAID",
    maxDaily: 1500,
    pregnancy: NSAID_PREG,
    minAge: [12, "caution", "not usually given under 12"],
  },
  etoricoxib: {
    cls: "NSAID",
    maxDaily: 120,
    pregnancy: NSAID_PREG,
    minAge: [16, "avoid", "not for under 16"],
  },
  aspirin: {
    cls: "Antiplatelet",
    maxDaily: 4000,
    minAge: [16, "avoid", "aspirin under 16 can cause Reye's syndrome"],
  },
  clopidogrel: { cls: "Antiplatelet" },
  thiocolchicoside: {
    cls: "Muscle relaxant",
    maxDaily: 16,
    pregnancy: ["avoid", "not to be used in pregnancy"],
    breastfeeding: ["avoid", "not to be used while breastfeeding"],
    minAge: [16, "avoid", "not for under 16"],
  },
  amoxicillin: {
    cls: "Penicillin",
    maxDaily: 3000,
    child: {
      dayMgKg: 90,
      usual: "25–45 mg/kg/day in 2–3 doses (up to 90 high dose)",
    },
  },
  azithromycin: {
    cls: "Macrolide",
    maxDaily: 500,
    child: { dayMgKg: 10, usual: "10 mg/kg once a day" },
  },
  clarithromycin: {
    cls: "Macrolide",
    maxDaily: 1000,
    pregnancy: ["caution", "avoid unless the benefit is clear"],
  },
  cefixime: {
    cls: "Cephalosporin",
    maxDaily: 400,
    child: { dayMgKg: 8, usual: "8 mg/kg/day in 1–2 doses" },
  },
  cefuroxime: {
    cls: "Cephalosporin",
    maxDaily: 1000,
    child: { dayMgKg: 30, usual: "15 mg/kg twice a day" },
  },
  cefpodoxime: {
    cls: "Cephalosporin",
    maxDaily: 800,
    child: { dayMgKg: 10, usual: "5 mg/kg twice a day" },
  },
  ciprofloxacin: {
    cls: "Fluoroquinolone",
    maxDaily: 1500,
    minAge: FQ_CHILD,
    pregnancy: FQ_PREG,
    breastfeeding: FQ_BF,
  },
  ofloxacin: {
    cls: "Fluoroquinolone",
    maxDaily: 800,
    minAge: FQ_CHILD,
    pregnancy: FQ_PREG,
    breastfeeding: FQ_BF,
  },
  levofloxacin: {
    cls: "Fluoroquinolone",
    maxDaily: 1000,
    minAge: FQ_CHILD,
    pregnancy: FQ_PREG,
    breastfeeding: FQ_BF,
  },
  moxifloxacin: { cls: "Fluoroquinolone", pregnancy: FQ_PREG },
  doxycycline: {
    cls: "Tetracycline",
    maxDaily: 200,
    minAge: [8, "avoid", "stains growing teeth under 8"],
    pregnancy: ["avoid", "affects the baby's teeth and bones"],
    breastfeeding: ["caution", "avoid long courses while breastfeeding"],
  },
  metronidazole: {
    cls: "Nitroimidazole",
    maxDaily: 2000,
    child: { dayMgKg: 30, usual: "7.5 mg/kg three times a day" },
    pregnancy: [
      "caution",
      "avoid high doses, especially in the first trimester",
    ],
    breastfeeding: ["caution", "large doses pass into breast milk"],
  },
  ornidazole: {
    cls: "Nitroimidazole",
    maxDaily: 1500,
    pregnancy: ["caution", "avoid in the first trimester"],
  },
  nitrofurantoin: { maxDaily: 400, pregnancy: ["caution", "avoid near term"] },
  linezolid: { maxDaily: 1200 },
  fluconazole: {
    cls: "Azole antifungal",
    maxDaily: 400,
    pregnancy: ["caution", "avoid repeated or high doses in pregnancy"],
  },
  terbinafine: {
    maxDaily: 250,
    pregnancy: ["caution", "avoid unless essential"],
    breastfeeding: ["avoid", "passes into breast milk"],
  },
  albendazole: {
    maxDaily: 800,
    pregnancy: ["avoid", "not in the first trimester"],
    minAge: [1, "caution", "under 2 years use 200 mg"],
  },
  ivermectin: {
    pregnancy: ["avoid", "not used in pregnancy"],
    minAge: [5, "caution", "not for children under 15 kg"],
  },
  acyclovir: { maxDaily: 4000 },
  oseltamivir: { maxDaily: 150 },
  pantoprazole: { cls: "PPI", maxDaily: 80 },
  rabeprazole: { cls: "PPI", maxDaily: 40 },
  omeprazole: { cls: "PPI", maxDaily: 40 },
  esomeprazole: { cls: "PPI", maxDaily: 80 },
  famotidine: { cls: "H2 blocker", maxDaily: 80 },
  domperidone: {
    maxDaily: 30,
    minAge: [12, "caution", "under 12 dose by weight (0.25 mg/kg)"],
  },
  ondansetron: {
    cls: "Antiemetic 5-HT3",
    maxDaily: 24,
    child: { doseMgKg: 0.15, usual: "0.15 mg/kg, up to 4 mg a dose" },
  },
  dicyclomine: {
    maxDaily: 160,
    minAge: [0.5, "avoid", "not for babies under 6 months"],
  },
  drotaverine: { maxDaily: 240 },
  racecadotril: { maxDaily: 300 },
  loperamide: {
    maxDaily: 16,
    minAge: [12, "avoid", "not for acute diarrhoea under 12"],
    pregnancy: ["caution", "avoid in the first trimester"],
  },
  cetirizine: {
    cls: "Antihistamine",
    maxDaily: 10,
    childMaxByAge: [
      [2, 2.5],
      [6, 5],
    ],
  },
  levocetirizine: {
    cls: "Antihistamine",
    maxDaily: 5,
    childMaxByAge: [[6, 2.5]],
  },
  fexofenadine: {
    cls: "Antihistamine",
    maxDaily: 180,
    childMaxByAge: [[12, 60]],
  },
  bilastine: {
    cls: "Antihistamine",
    maxDaily: 20,
    minAge: [6, "avoid", "not for under 6"],
  },
  chlorpheniramine: {
    cls: "Antihistamine",
    maxDaily: 24,
    minAge: [2, "avoid", "not for under 2"],
  },
  phenylephrine: {
    maxDaily: 60,
    minAge: [
      4,
      "avoid",
      "cold combinations with phenylephrine are not for under 4",
    ],
  },
  montelukast: {
    cls: "Leukotriene blocker",
    maxDaily: 10,
    childMaxByAge: [
      [6, 4],
      [15, 5],
    ],
  },
  dextromethorphan: {
    maxDaily: 120,
    minAge: [4, "avoid", "cough suppressants are not for under 4"],
  },
  ambroxol: { maxDaily: 120 },
  acetylcysteine: { maxDaily: 1200 },
  terbutaline: { maxDaily: 15 },
  metformin: {
    cls: "Biguanide",
    maxDaily: 2550,
    minAge: [10, "caution", "not usually given under 10"],
  },
  glimepiride: { cls: "Sulfonylurea", maxDaily: 8, pregnancy: DIAB_PREG },
  gliclazide: { cls: "Sulfonylurea", maxDaily: 320, pregnancy: DIAB_PREG },
  sitagliptin: { cls: "DPP-4 inhibitor", maxDaily: 100, pregnancy: DIAB_PREG },
  vildagliptin: { cls: "DPP-4 inhibitor", maxDaily: 100, pregnancy: DIAB_PREG },
  teneligliptin: { cls: "DPP-4 inhibitor", maxDaily: 40, pregnancy: DIAB_PREG },
  dapagliflozin: {
    cls: "SGLT2 inhibitor",
    maxDaily: 10,
    pregnancy: ["avoid", "not used in pregnancy"],
  },
  empagliflozin: {
    cls: "SGLT2 inhibitor",
    maxDaily: 25,
    pregnancy: ["avoid", "not used in pregnancy"],
  },
  voglibose: { maxDaily: 0.9 },
  amlodipine: { cls: "Calcium channel blocker", maxDaily: 10 },
  cilnidipine: { cls: "Calcium channel blocker", maxDaily: 20 },
  telmisartan: { cls: "ARB", maxDaily: 80, pregnancy: RAS_PREG },
  losartan: { cls: "ARB", maxDaily: 100, pregnancy: RAS_PREG },
  olmesartan: { cls: "ARB", maxDaily: 40, pregnancy: RAS_PREG },
  ramipril: { cls: "ACE inhibitor", maxDaily: 10, pregnancy: RAS_PREG },
  enalapril: { cls: "ACE inhibitor", maxDaily: 40, pregnancy: RAS_PREG },
  metoprolol: { cls: "Beta blocker", maxDaily: 400 },
  bisoprolol: { cls: "Beta blocker", maxDaily: 20 },
  atenolol: { cls: "Beta blocker", maxDaily: 100 },
  hydrochlorothiazide: { cls: "Thiazide", maxDaily: 50 },
  furosemide: { cls: "Loop diuretic" },
  spironolactone: { pregnancy: ["avoid", "not used in pregnancy"] },
  atorvastatin: {
    cls: "Statin",
    maxDaily: 80,
    pregnancy: STATIN_PREG,
    breastfeeding: STATIN_BF,
  },
  rosuvastatin: {
    cls: "Statin",
    maxDaily: 40,
    pregnancy: STATIN_PREG,
    breastfeeding: STATIN_BF,
  },
  fenofibrate: {
    maxDaily: 200,
    pregnancy: ["caution", "avoid unless essential"],
  },
  levothyroxine: {},
  carbimazole: {
    maxDaily: 60,
    pregnancy: [
      "caution",
      "propylthiouracil is preferred in the first trimester",
    ],
  },
  "tranexamic acid": { maxDaily: 4000 },
  cholecalciferol: { maxDaily: 10000, unit: "IU" },
  pregabalin: {
    cls: "Gabapentinoid",
    maxDaily: 600,
    pregnancy: ["caution", "use only if clearly needed"],
  },
  gabapentin: {
    cls: "Gabapentinoid",
    maxDaily: 3600,
    pregnancy: ["caution", "use only if clearly needed"],
  },
  amitriptyline: {
    cls: "Tricyclic antidepressant",
    maxDaily: 150,
    pregnancy: ["caution", "use only if clearly needed"],
  },
  escitalopram: {
    cls: "SSRI",
    maxDaily: 20,
    pregnancy: ["caution", "use only if clearly needed"],
  },
  betahistine: { maxDaily: 48 },
  cinnarizine: { maxDaily: 225 },
  flunarizine: { maxDaily: 10 },
  tamsulosin: { maxDaily: 0.8 },
  colchicine: { maxDaily: 2, pregnancy: ["caution", "avoid unless essential"] },
  febuxostat: {
    maxDaily: 120,
    pregnancy: ["avoid", "not used in pregnancy"],
    breastfeeding: ["avoid", "not used while breastfeeding"],
  },
  prednisolone: { cls: "Corticosteroid" },
  methylprednisolone: { cls: "Corticosteroid" },
  deflazacort: { cls: "Corticosteroid" },
  adapalene: {
    pregnancy: ["avoid", "retinoids are not used in pregnancy"],
    topicalToo: true,
  },
};

const ALIASES: Record<string, string> = {
  acetaminophen: "paracetamol",
  "vitamin d3": "cholecalciferol",
  "vitamin d": "cholecalciferol",
  "metoprolol succinate": "metoprolol",
  "metoprolol tartrate": "metoprolol",
  aciclovir: "acyclovir",
  chlorphenamine: "chlorpheniramine",
};

/** Words in an allergy note that point at a whole group of medicines. */
const ALLERGY_GROUPS: {
  re: RegExp;
  label: string;
  classes: string[];
  ingredients?: string[];
  cross?: string[];
}[] = [
  {
    re: /penicillin|amoxy|amoxi|ampicillin/,
    label: "penicillin",
    classes: ["Penicillin"],
    cross: ["Cephalosporin"],
  },
  { re: /cephalospor|cef/, label: "cephalosporin", classes: ["Cephalosporin"] },
  {
    re: /sulfa|sulpha|sulfonamide|sulphonamide/,
    label: "sulfa",
    classes: [],
    ingredients: ["silver sulfadiazine"],
  },
  {
    re: /nsaid|aspirin|ibuprofen|diclofenac|painkiller/,
    label: "NSAID / aspirin",
    classes: ["NSAID"],
    ingredients: ["aspirin"],
  },
  {
    re: /macrolide|azithro|erythro|clarithro/,
    label: "macrolide",
    classes: ["Macrolide"],
  },
  {
    re: /quinolone|floxacin/,
    label: "fluoroquinolone",
    classes: ["Fluoroquinolone"],
  },
  { re: /tetracycline|doxy/, label: "tetracycline", classes: ["Tetracycline"] },
  { re: /statin/, label: "statin", classes: ["Statin"] },
];

const NO_ALLERGY =
  /^(none|no|nil|nkda|nka|na|n\/a|-|no known( drug)? allerg(y|ies)|not known|nothing)$/i;
/** Allergy-note words that are not medicine names. */
const GENERIC_WORDS = new Set([
  "allergy",
  "allergic",
  "tablet",
  "tablets",
  "syrup",
  "medicine",
  "medicines",
  "drug",
  "drugs",
  "injection",
  "rash",
  "food",
  "dust",
  "mild",
  "severe",
]);
const TOPICAL = new Set([
  "cream",
  "ointment",
  "gel",
  "lotion",
  "soap",
  "drops",
  "spray",
  "inhaler",
]);

type Ingredient = {
  name: string;
  rule: Rule | undefined;
  amount: number | null;
  unit: "mg" | "IU" | null;
  perMl: number | null;
};

function normName(raw: string): string {
  let n = raw.toLowerCase().trim();
  const inParen = /\(([^)]+)\)/.exec(n)?.[1]?.trim();
  if (inParen && (RX_RULES[inParen] || ALIASES[inParen])) n = inParen;
  n = n
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(sr|xr|xl|er|cr|od|ds|forte)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ALIASES[n] ?? n;
}

function ruleFor(name: string): Rule | undefined {
  if (RX_RULES[name]) return RX_RULES[name];
  const key = Object.keys(RX_RULES).find(
    (k) => name.startsWith(`${k} `) || name.endsWith(` ${k}`),
  );
  return key ? RX_RULES[key] : undefined;
}

function parseAmount(
  part: string,
): { amount: number; unit: "mg" | "IU"; perMl: number | null } | null {
  const m =
    /(\d+(?:\.\d+)?)\s*(mg|mcg|µg|g|iu)\b(?:\s*(?:\/|per)\s*(\d+(?:\.\d+)?)?\s*ml)?/i.exec(
      part.replace(/,/g, ""),
    );
  if (!m) return null;
  const v = Number(m[1]);
  const u = (m[2] ?? "").toLowerCase();
  const amount =
    u === "g" ? v * 1000 : u === "mcg" || u === "µg" ? v / 1000 : v;
  return {
    amount,
    unit: u === "iu" ? "IU" : "mg",
    perMl: m[3] ? Number(m[3]) : m[0].toLowerCase().includes("ml") ? 1 : null,
  };
}

function ingredientsOf(line: RxSafetyLine): Ingredient[] {
  const generic = (line.genericName || line.medicineName || "").trim();
  if (!generic) return [];
  const names = generic
    .split(/\s\+\s|\s*\+\s*/)
    .map((n) => normName(n))
    .filter(Boolean);
  const strengths = (line.dosage ?? "").split("+").map((s) => parseAmount(s));
  // "... per 5 ml" written once at the end applies to every part.
  const sharedMl = strengths.at(-1)?.perMl ?? null;
  return names.map((name, i) => {
    const s =
      names.length === strengths.length
        ? strengths[i]
        : names.length === 1
          ? strengths[0]
          : null;
    return {
      name,
      rule: ruleFor(name),
      amount: s?.amount ?? null,
      unit: s?.unit ?? null,
      perMl: s?.perMl ?? (s ? sharedMl : null),
    };
  });
}

/** Units per dose and per day from "1-0-1", "BD", "SOS"…; null per day when not fixed. */
function schedule(frequency: string | null | undefined): {
  perDose: number;
  perDay: number | null;
} {
  const f = (frequency ?? "").trim();
  if (!f) return { perDose: 1, perDay: null };
  const parts = f.split("-").map((p) => p.trim());
  if (
    parts.length > 1 &&
    parts.every((p) => /^(\d+(\.\d+)?|½|1\/2)$/.test(p))
  ) {
    const nums = parts.map((p) => (p === "½" || p === "1/2" ? 0.5 : Number(p)));
    return {
      perDose: Math.max(...nums),
      perDay: nums.reduce((a, b) => a + b, 0),
    };
  }
  return { perDose: 1, perDay: dosesPerDay(f) };
}

function liquidVolume(line: RxSafetyLine): number | null {
  const m = /(\d+(?:\.\d+)?)\s*ml\b/i.exec(line.instructions ?? "");
  return m ? Number(m[1]) : null;
}

function isTopical(form: string | null | undefined) {
  return TOPICAL.has((form ?? "").trim().toLowerCase());
}

const round = (n: number) =>
  n >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
const fmt = (n: number, unit: string) =>
  `${round(n).toLocaleString("en-IN")} ${unit}`;
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** All warnings for a prescription, most serious first. */
export function checkRxSafety(
  lines: RxSafetyLine[],
  patient: RxSafetyPatient,
): RxSafetyWarning[] {
  const out: RxSafetyWarning[] = [];
  const add = (w: RxSafetyWarning) => {
    if (!out.some((o) => o.kind === w.kind && o.title === w.title)) out.push(w);
  };
  const age = patient.ageYears;
  const weight =
    patient.weightKg && patient.weightKg > 0 ? patient.weightKg : null;
  const isChild =
    (age != null && age < 12) ||
    (weight != null && weight < 30 && (age == null || age < 18));
  const preg = (patient.pregnancy ?? "").toLowerCase();
  const allergies = patient.allergies
    .flatMap((a) => a.split(/[,;\n]|\band\b/i))
    .map((a) =>
      a
        .trim()
        .toLowerCase()
        .replace(/^allerg(y|ic) to\s+/, ""),
    )
    .filter((a) => a.length >= 3 && !NO_ALLERGY.test(a));

  type Daily = {
    name: string;
    unit: "mg" | "IU";
    total: number;
    lines: number[];
    rule: Rule;
  };
  const daily = new Map<string, Daily>();
  const seenIngredient = new Map<string, number>();
  const seenClass = new Map<string, { line: number; name: string }>();

  lines.forEach((line, i) => {
    const label = line.medicineName.trim();
    if (!label) return;
    const topical = isTopical(line.form);
    const ings = ingredientsOf(line);
    const words = `${label} ${(line.brands ?? []).join(" ")}`.toLowerCase();

    // Allergies: a name, a brand, or a whole group.
    for (const a of allergies) {
      const nameHit = ings.some(
        (g) => a.includes(g.name) || (g.name.length >= 5 && g.name.includes(a)),
      );
      const brandHit = a
        .split(/\s+/)
        .map((w) => w.replace(/[^a-z0-9]/g, ""))
        .some(
          (w) =>
            w.length >= 4 &&
            !GENERIC_WORDS.has(w) &&
            new RegExp(`(^|[^a-z])${w}`).test(words),
        );
      if (nameHit || brandHit) {
        add({
          level: "stop",
          kind: "allergy",
          title: `Allergy: ${label}`,
          detail: `The patient's allergy note says "${a}".`,
          lines: [i],
        });
        continue;
      }
      for (const g of ALLERGY_GROUPS) {
        if (!g.re.test(a)) continue;
        const direct = ings.find(
          (x) =>
            (x.rule?.cls && g.classes.includes(x.rule.cls)) ||
            g.ingredients?.includes(x.name),
        );
        if (direct) {
          add({
            level: "stop",
            kind: "allergy",
            title: `Allergy: ${label}`,
            detail: `${title(direct.name)} is ${direct.rule?.cls ? `a ${direct.rule.cls.toLowerCase()}` : "in this group"}; the patient is allergic to ${g.label} ("${a}").`,
            lines: [i],
          });
        } else {
          const cross = ings.find(
            (x) => x.rule?.cls && g.cross?.includes(x.rule.cls),
          );
          if (cross)
            add({
              level: "check",
              kind: "allergy",
              title: `Possible cross-allergy: ${label}`,
              detail: `A small number of people allergic to ${g.label} also react to ${cross.rule?.cls?.toLowerCase()}s.`,
              lines: [i],
            });
        }
      }
    }

    for (const g of ings) {
      const r = g.rule;
      if (!r) continue;
      const systemic = !topical;
      if (!systemic && !r.topicalToo) continue;

      // The same medicine twice, and two of one class.
      if (systemic) {
        const prev = seenIngredient.get(g.name);
        if (prev != null && prev !== i) {
          add({
            level: "check",
            kind: "duplicate",
            title: `${title(g.name)} is in two medicines`,
            detail: `${lines[prev]?.medicineName} and ${label} both contain ${g.name}. The daily total is checked below.`,
            lines: [prev, i],
          });
        } else seenIngredient.set(g.name, i);
        if (r.cls && r.cls !== "Antiplatelet") {
          const pc = seenClass.get(r.cls);
          if (pc && pc.line !== i && pc.name !== g.name) {
            add({
              level: "check",
              kind: "class",
              title: `Two ${r.cls === "PPI" ? "PPIs" : `${r.cls.toLowerCase()}s`}`,
              detail: `${lines[pc.line]?.medicineName} and ${label} are both ${r.cls === "PPI" ? "PPIs" : `${r.cls.toLowerCase()}s`}. Usually one is enough.`,
              lines: [pc.line, i],
            });
          } else if (!pc) seenClass.set(r.cls, { line: i, name: g.name });
        }
      }

      // Pregnancy and breastfeeding.
      if (preg === "pregnant" && r.pregnancy) {
        add({
          level: r.pregnancy[0] === "avoid" ? "stop" : "check",
          kind: "pregnancy",
          title: `${r.pregnancy[0] === "avoid" ? "Avoid in pregnancy" : "Check in pregnancy"}: ${label}`,
          detail: `${title(g.name)}: ${r.pregnancy[1]}.`,
          lines: [i],
        });
      }
      if (preg === "breastfeeding" && r.breastfeeding) {
        add({
          level: r.breastfeeding[0] === "avoid" ? "stop" : "check",
          kind: "breastfeeding",
          title: `${r.breastfeeding[0] === "avoid" ? "Avoid while breastfeeding" : "Check while breastfeeding"}: ${label}`,
          detail: `${title(g.name)}: ${r.breastfeeding[1]}.`,
          lines: [i],
        });
      }

      // Age limits.
      if (age != null && r.minAge && age < r.minAge[0]) {
        add({
          level: r.minAge[1] === "avoid" ? "stop" : "check",
          kind: "child",
          title: `${r.minAge[1] === "avoid" ? "Not for this age" : "Check for this age"}: ${label}`,
          detail: `${title(g.name)}: ${r.minAge[2]}. The patient is ${age < 1 ? `${Math.round(age * 12)} months` : `${Math.floor(age)} years`} old.`,
          lines: [i],
        });
      }
      if (!systemic) continue;

      // Amounts: per dose and per day.
      const sch = schedule(line.frequency);
      let perDose: number | null = null;
      if (g.amount != null) {
        if (g.perMl != null) {
          const vol = liquidVolume(line);
          if (vol != null) perDose = (g.amount / g.perMl) * vol * sch.perDose;
        } else {
          perDose = g.amount * sch.perDose;
        }
      }
      const perDay =
        perDose != null && sch.perDay != null
          ? (perDose / sch.perDose) * sch.perDay
          : null;
      if (perDay != null && g.unit) {
        const d = daily.get(g.name) ?? {
          name: g.name,
          unit: g.unit,
          total: 0,
          lines: [],
          rule: r,
        };
        d.total += perDay;
        d.lines.push(i);
        daily.set(g.name, d);
      }

      // Children: dose by weight.
      if (isChild && (r.child || r.childMaxByAge)) {
        if (r.child && !weight) {
          add({
            level: "info",
            kind: "need-weight",
            title: `Add the child's weight to check ${label}`,
            detail: `${title(g.name)} is dosed by weight in children (${r.child.usual ?? "mg/kg"}).`,
            lines: [i],
          });
        }
        if (r.child && weight) {
          const doseCap = r.child.doseMgKg ? r.child.doseMgKg * weight : null;
          const dayCap = r.child.dayMgKg ? r.child.dayMgKg * weight : null;
          if (doseCap && perDose != null && perDose > doseCap * 1.1) {
            add({
              level: "stop",
              kind: "child-dose",
              title: `Dose too high for ${round(weight)} kg: ${label}`,
              detail: `${fmt(perDose, "mg")} a dose; for ${round(weight)} kg the usual most is ${fmt(doseCap, "mg")} (${r.child.doseMgKg} mg/kg).`,
              lines: [i],
            });
          } else if (dayCap && perDay != null && perDay > dayCap * 1.1) {
            add({
              level: "stop",
              kind: "child-dose",
              title: `Daily dose too high for ${round(weight)} kg: ${label}`,
              detail: `${fmt(perDay, "mg")} a day; for ${round(weight)} kg the usual most is ${fmt(dayCap, "mg")} (${r.child.dayMgKg} mg/kg/day).`,
              lines: [i],
            });
          } else if (perDose == null && g.perMl != null && g.amount != null) {
            const target =
              doseCap ??
              (dayCap ? dayCap / Math.max(sch.perDay ?? 1, 1) : null);
            if (target) {
              const ml = (target / g.amount) * g.perMl;
              add({
                level: "info",
                kind: "need-weight",
                title: `Dose guide for ${round(weight)} kg: ${label}`,
                detail: `About ${fmt(target, "mg")} a dose = ${round(ml)} ml of ${line.dosage}. Write the ml in the instructions to check it.`,
                lines: [i],
              });
            }
          }
        }
      }
    }
  });

  // Daily maximums, added up across lines.
  for (const d of daily.values()) {
    let cap = d.rule.maxDaily ?? null;
    let why = "adult maximum";
    if (isChild && age != null && d.rule.childMaxByAge) {
      const band = d.rule.childMaxByAge.find(([under]) => age < under);
      if (band) {
        cap = band[1];
        why = `maximum under ${band[0]} years`;
      }
    }
    if (cap != null && d.total > cap * 1.0001) {
      const names = [
        ...new Set(d.lines.map((l) => lines[l]?.medicineName)),
      ].join(" + ");
      add({
        level: "stop",
        kind: "max-dose",
        title: `Too much ${d.name} a day`,
        detail: `${names}: ${fmt(d.total, d.unit)} a day; the ${why} is ${fmt(cap, d.unit)}.`,
        lines: d.lines,
      });
    }
  }

  // Dual blockade of the renin system.
  const classes = new Map<string, number>();
  lines.forEach((l, i) => {
    if (isTopical(l.form)) return;
    for (const g of ingredientsOf(l))
      if (g.rule?.cls) classes.set(g.rule.cls, i);
  });
  if (classes.has("ARB") && classes.has("ACE inhibitor")) {
    add({
      level: "stop",
      kind: "pair",
      title: "ARB with an ACE inhibitor",
      detail:
        "Using both raises the risk of kidney injury and high potassium. Usually only one is used.",
      lines: [classes.get("ARB")!, classes.get("ACE inhibitor")!],
    });
  }

  const order: Record<RxSafetyLevel, number> = { stop: 0, check: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

/** Age in whole years (with months for babies) from a date of birth. */
export function ageInYears(
  dob: Date | string | null | undefined,
  now = new Date(),
): number | null {
  if (!dob) return null;
  const d = typeof dob === "string" ? new Date(dob) : dob;
  if (Number.isNaN(d.getTime())) return null;
  const years = (now.getTime() - d.getTime()) / (365.25 * 86_400_000);
  return years < 0 ? null : Math.round(years * 100) / 100;
}
