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

/** Speciality slugs suggested by free text, most specific row first. */
export function specialitySlugsForText(text: string): string[] {
  const slugs: string[] = [];
  for (const row of ALIAS_MATCHERS) {
    if (row.patterns.some((re) => re.test(text)) && !slugs.includes(row.slug)) {
      slugs.push(row.slug);
    }
  }
  return slugs;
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
