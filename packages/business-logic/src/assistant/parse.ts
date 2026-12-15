export type BookingIntent = {
  specialityHint: string | null;
  cityHint: string | null;
  queryHint: string | null;
  wantsSoon: boolean;
};

const SPECIALITY_ALIASES: Array<{ keys: string[]; slug: string; label: string }> =
  [
    { keys: ["cardiolog", "heart", "cardiac"], slug: "cardiology", label: "Cardiology" },
    { keys: ["dermatolog", "skin", "acne"], slug: "dermatology", label: "Dermatology" },
    { keys: ["pediatric", "paediatric", "child", "kids"], slug: "pediatrics", label: "Pediatrics" },
    { keys: ["orthop", "bone", "joint", "fracture"], slug: "orthopedics", label: "Orthopedics" },
    { keys: ["gyne", "gyna", "obstetric", "pregnancy"], slug: "gynecology", label: "Gynecology" },
    { keys: ["ent", "ear", "throat", "nose"], slug: "ent", label: "ENT" },
    { keys: ["dentist", "dental", "tooth", "teeth"], slug: "dentistry", label: "Dentistry" },
    { keys: ["general physician", "gp", "fever", "cold", "flu"], slug: "general-physician", label: "General Physician" },
    { keys: ["neurolog", "migraine", "brain"], slug: "neurology", label: "Neurology" },
    { keys: ["psychiatr", "mental", "anxiety", "depression"], slug: "psychiatry", label: "Psychiatry" },
  ];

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

  let specialityHint: string | null = null;
  for (const row of SPECIALITY_ALIASES) {
    if (row.keys.some((k) => lower.includes(k))) {
      specialityHint = row.slug;
      break;
    }
  }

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
  if (intent.specialityHint) parts.push(`speciality “${intent.specialityHint}”`);
  if (intent.cityHint) parts.push(`city “${intent.cityHint}”`);
  if (intent.queryHint) parts.push(`name “${intent.queryHint}”`);
  if (intent.wantsSoon) parts.push("soonest availability");
  return parts.length ? parts.join(", ") : "general doctor search";
}
