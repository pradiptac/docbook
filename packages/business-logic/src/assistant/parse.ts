export type BookingIntent = {
  specialityHint: string | null;
  cityHint: string | null;
  queryHint: string | null;
  wantsSoon: boolean;
};

/**
 * Lay terms → speciality slugs. Rows are checked in order (the assistant takes
 * the first match). Keys of 3 letters or fewer must be whole words ("ent" is
 * not "dentist", "ear" is not "near"); longer keys match the start of a word
 * ("cardiolog" matches "cardiologist", not "pericardiology"). A RegExp key is
 * used as is, e.g. "heart" as a whole word so "heartburn" stays gastro.
 */
const SPECIALITY_ALIASES: Array<{
  keys: Array<string | RegExp>;
  slug: string;
  label: string;
}> = [
  {
    keys: ["gastro", "stomach", "digest", "acidity", "heartburn", "liver"],
    slug: "gastroenterology",
    label: "Gastroenterology",
  },
  {
    keys: ["cardiolog", /\bheart\b/i, "cardiac", "chest pain"],
    slug: "cardiology",
    label: "Cardiology",
  },
  {
    keys: ["dermatolog", "skin", "acne", "rash", "hair fall"],
    slug: "dermatology",
    label: "Dermatology",
  },
  {
    keys: ["pediatric", "paediatric", "child", "kids", "baby"],
    slug: "pediatrics",
    label: "Pediatrics",
  },
  {
    keys: ["orthop", "bone", "joint", "fracture", "knee", "back pain"],
    slug: "orthopedics",
    label: "Orthopedics",
  },
  { keys: ["gyne", "gyna", "period"], slug: "gynecology", label: "Gynecology" },
  {
    keys: ["obstetric", "pregnan", "prenatal"],
    slug: "obstetrics",
    label: "Obstetrics",
  },
  {
    keys: ["dentist", "dental", "tooth", "teeth"],
    slug: "dentistry",
    label: "Dentistry",
  },
  {
    keys: ["ent", "ear", "ears", "throat", "nose", "sinus", "tonsil"],
    slug: "ent",
    label: "ENT",
  },
  {
    keys: ["ophthalm", "eye", "eyes", "vision"],
    slug: "ophthalmology",
    label: "Ophthalmology",
  },
  {
    keys: ["neurolog", "migraine", "brain", "seizure"],
    slug: "neurology",
    label: "Neurology",
  },
  {
    keys: ["psychiatr", "mental", "anxiety", "depression"],
    slug: "psychiatry",
    label: "Psychiatry",
  },
  {
    keys: ["psycholog", "counsel", "therapist"],
    slug: "psychology",
    label: "Psychology",
  },
  { keys: ["diabet", "sugar"], slug: "diabetology", label: "Diabetology" },
  { keys: ["nephrolog", "kidney"], slug: "nephrology", label: "Nephrology" },
  {
    keys: ["urolog", "urine", "urinary", "prostate"],
    slug: "urology",
    label: "Urology",
  },
  {
    keys: ["pulmonolog", "lung", "lungs", "asthma", "breathing"],
    slug: "pulmonology",
    label: "Pulmonology",
  },
  {
    keys: ["oncolog", "cancer", "tumour", "tumor"],
    slug: "oncology",
    label: "Oncology",
  },
  { keys: ["physio"], slug: "physiotherapy", label: "Physiotherapy" },
  {
    keys: [
      "general physician",
      "physician",
      "gp",
      "fever",
      "cold",
      "flu",
      "cough",
    ],
    slug: "general-physician",
    label: "General Physician",
  },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const ALIAS_MATCHERS = SPECIALITY_ALIASES.map((row) => ({
  slug: row.slug,
  patterns: row.keys.map((k) =>
    k instanceof RegExp
      ? k
      : new RegExp(
          k.length <= 3 ? `\\b${escapeRegExp(k)}\\b` : `\\b${escapeRegExp(k)}`,
          "i",
        ),
  ),
}));

/**
 * Edit distance where swapping two adjacent letters counts as one edit
 * (optimal string alignment), bailing out once it exceeds `max`.
 */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const at = (row: number[], j: number) => row[j] ?? Number.POSITIVE_INFINITY;
  let prevPrev: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur: number[] = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(at(prev, j) + 1, at(cur, j - 1) + 1, at(prev, j - 1) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, at(prevPrev, j - 2) + 1);
      }
      cur.push(value);
      rowMin = Math.min(rowMin, value);
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = cur;
  }
  return Math.min(at(prev, b.length), max + 1);
}

/**
 * Typo-tolerant keys: single words of 7+ letters ("dermatolog", "dentist").
 * Shorter keys stay exact-only so "rental" never reads as "dental".
 */
const FUZZY_KEYS = SPECIALITY_ALIASES.flatMap((row) =>
  row.keys
    .filter((k): k is string => typeof k === "string")
    .filter((k) => k.length >= 7 && /^[a-z]+$/.test(k))
    .map((key) => ({ key, slug: row.slug, max: key.length >= 10 ? 2 : 1 })),
);

function fuzzySpecialitySlugs(text: string): string[] {
  const tokens = text.toLowerCase().match(/[a-z]{6,}/g) ?? [];
  const slugs: string[] = [];
  for (const token of tokens) {
    for (const { key, slug, max } of FUZZY_KEYS) {
      if (token[0] !== key[0] || slugs.includes(slug)) continue;
      // Keys are prefixes ("cardiolog"), so compare against the token's
      // start, allowing for one inserted or dropped letter.
      for (const len of [key.length - 1, key.length, key.length + 1]) {
        if (len > token.length) continue;
        if (editDistance(token.slice(0, len), key, max) <= max) {
          slugs.push(slug);
          break;
        }
      }
    }
  }
  return slugs;
}

/** Speciality slugs suggested by free text, most specific row first. */
export function specialitySlugsForText(text: string): string[] {
  const slugs: string[] = [];
  for (const row of ALIAS_MATCHERS) {
    if (row.patterns.some((re) => re.test(text)) && !slugs.includes(row.slug)) {
      slugs.push(row.slug);
    }
  }
  // Exact aliases win; only fall back to typo matching when nothing matched.
  return slugs.length ? slugs : fuzzySpecialitySlugs(text);
}

const CITY_HINTS = [
  "mumbai",
  "delhi",
  "bengaluru",
  "bangalore",
  "hyderabad",
  "chennai",
  "kolkata",
  "pune",
  "ahmedabad",
  "jaipur",
  "lucknow",
  "chandigarh",
  "kochi",
  "gurgaon",
  "gurugram",
  "noida",
];

export function parseBookingIntent(message: string): BookingIntent {
  const lower = message.toLowerCase();

  const specialityHint = specialitySlugsForText(message)[0] ?? null;

  let cityHint: string | null = null;
  const inMatch = lower.match(
    /\b(?:in|at|near)\s+([a-z][a-z\s]{1,30}?)(?:\s+(?:tomorrow|today|asap|please|for)|[.?!]|$)/i,
  );
  if (inMatch?.[1]) {
    const candidate = inMatch[1].trim();
    const known = CITY_HINTS.find(
      (c) => candidate.includes(c) || c.includes(candidate.split(/\s+/)[0]!),
    );
    cityHint = known
      ? known === "bangalore"
        ? "Bengaluru"
        : known === "gurugram" || known === "gurgaon"
          ? "Gurugram"
          : known.charAt(0).toUpperCase() + known.slice(1)
      : candidate
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
  } else {
    for (const c of CITY_HINTS) {
      if (lower.includes(c)) {
        cityHint =
          c === "bangalore"
            ? "Bengaluru"
            : c === "gurugram" || c === "gurgaon"
              ? "Gurugram"
              : c.charAt(0).toUpperCase() + c.slice(1);
        break;
      }
    }
  }

  const wantsSoon = /\b(today|tomorrow|asap|urgent|soon|earliest|now)\b/i.test(
    message,
  );

  // Free-text doctor name fragments (Dr X)
  const nameMatch = message.match(/\bdr\.?\s+([a-zA-Z][a-zA-Z\s]{1,40})/i);
  const queryHint = nameMatch?.[1]?.trim() ?? null;

  return { specialityHint, cityHint, queryHint, wantsSoon };
}

export function intentSummary(intent: BookingIntent): string {
  const parts: string[] = [];
  if (intent.specialityHint)
    parts.push(`speciality “${intent.specialityHint}”`);
  if (intent.cityHint) parts.push(`city “${intent.cityHint}”`);
  if (intent.queryHint) parts.push(`name “${intent.queryHint}”`);
  if (intent.wantsSoon) parts.push("soonest availability");
  return parts.length ? parts.join(", ") : "general doctor search";
}
