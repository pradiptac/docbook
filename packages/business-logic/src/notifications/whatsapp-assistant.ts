/**
 * WhatsApp booking assistant: pure parsing, phone and reply helpers.
 * No database access here; see whatsapp-inbound.ts for the conversation.
 */
import { indianMobileLocalDigits } from "@docbook/validation";

/** Old commands: BOOK <doctorSlug> <ISO-startsAt> and CONFIRM <holdId>. */
function parseCommand(text: string):
  | { kind: "book"; doctorSlug: string; startsAt: string }
  | { kind: "confirm"; holdId: string }
  | null {
  const t = text.trim().replace(/\s+/g, " ");
  const book = /^BOOK\s+(\S+)\s+(\S+)/i.exec(t);
  if (book?.[1] && book[2]) return { kind: "book", doctorSlug: book[1], startsAt: book[2] };
  const confirm = /^CONFIRM\s+(\S+)/i.exec(t);
  if (confirm?.[1]) return { kind: "confirm", holdId: confirm[1] };
  return null;
}

export type WaIntent =
  | { kind: "menu" }
  | { kind: "find"; query: string; city: string | null }
  | { kind: "visits" }
  | { kind: "cancel_list" }
  | { kind: "cancel_pick"; index: number }
  | { kind: "yes" }
  | { kind: "no" }
  | { kind: "support" }
  | { kind: "book"; doctorSlug: string; startsAt: string }
  | { kind: "confirm"; holdId: string }
  | { kind: "unknown"; text: string };

export type WaIntentKind = WaIntent["kind"];

/** Short labels for the admin "Recent messages" panel. */
export const WA_INTENT_LABEL: Record<WaIntentKind, string> = {
  menu: "Menu",
  find: "Find a doctor",
  visits: "My visits",
  cancel_list: "Cancel a visit",
  cancel_pick: "Cancel a visit",
  yes: "Confirm visit",
  no: "Not coming",
  support: "Support",
  book: "Book (command)",
  confirm: "Confirm hold (command)",
  unknown: "Other",
};

const MENU_WORDS = new Set([
  "hi", "hii", "hiii", "hello", "hey", "helo", "menu", "help", "start", "namaste", "namaskar", "नमस्ते", "नमस्कार",
]);
const YES_WORDS = new Set(["yes", "y", "yeah", "yep", "haan", "haa", "han", "ha", "hanji", "haanji", "हाँ", "हां", "ji"]);
const NO_WORDS = new Set(["no", "n", "nope", "nahi", "nahin", "na", "नहीं", "नही"]);
const VISIT_PHRASES = new Set(["2", "my visits", "visits", "my visit", "my appointments", "appointments", "my bookings", "bookings"]);
const SUPPORT_PHRASES = new Set(["4", "support", "talk to support", "help desk", "agent", "human", "customer care"]);
const DOCTORISH = /\b(doctor|doctors|dr|specialist|clinic|hospital|dentist|physician|surgeon|[a-z]+olog(y|ist)|paediatrician|pediatrician|gynaec|gynec|ortho|ent|derma|skin|eye|child)\b/;

/** City aliases people type → the name we store. */
export const CITY_ALIASES: Record<string, string> = {
  bangalore: "Bengaluru",
  bengaluru: "Bengaluru",
  bombay: "Mumbai",
  gurgaon: "Gurugram",
  calcutta: "Kolkata",
  madras: "Chennai",
  poona: "Pune",
  "new delhi": "Delhi",
  trivandrum: "Thiruvananthapuram",
  vizag: "Visakhapatnam",
  baroda: "Vadodara",
  mysore: "Mysuru",
  mangalore: "Mangaluru",
  pondicherry: "Puducherry",
};

/** Lower-case, keep letters (any script) and digits, single spaces. */
export function normalizeWaText(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function titleCase(s: string): string {
  return s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

/**
 * Canonical city for typed text using the known list and aliases, or null.
 * Comparison ignores case; the known list's spelling wins.
 */
export function resolveCity(text: string, knownCities: readonly string[]): string | null {
  const t = normalizeWaText(text);
  if (!t) return null;
  const exact = knownCities.find((c) => normalizeWaText(c) === t);
  if (exact) return exact;
  const alias = CITY_ALIASES[t];
  if (!alias) return null;
  return knownCities.find((c) => normalizeWaText(c) === normalizeWaText(alias)) ?? alias;
}

/**
 * Splits "dentist in pune" / "skin doctor bangalore" into the search words
 * and a city. "in/at/near <city>" is trusted even for unknown cities; a bare
 * trailing city must be known (or an alias).
 */
export function extractCity(text: string, knownCities: readonly string[]): { query: string; city: string | null } {
  const t = normalizeWaText(text);
  const m = /^(.*?)\s*\b(?:in|at|near)\s+([\p{L} ]{2,40})$/u.exec(t);
  if (m) {
    const cityText = (m[2] ?? "").trim();
    return { query: (m[1] ?? "").trim(), city: resolveCity(cityText, knownCities) ?? titleCase(cityText) };
  }
  const words = t.split(" ").filter(Boolean);
  for (const n of [2, 1]) {
    if (words.length < n) continue;
    const tail = words.slice(-n).join(" ");
    const city = resolveCity(tail, knownCities);
    if (city) return { query: words.slice(0, -n).join(" "), city };
  }
  return { query: t, city: null };
}

function stripFindPrefix(t: string): string {
  return t
    .replace(/^(?:please\s+)?(?:find|search|show|need|want|looking for|look for|book)\s+(?:me\s+)?(?:a\s+|an\s+)?/, "")
    .trim();
}

/** What the person wants, from one message. Old BOOK / CONFIRM commands still work. */
export function parseWhatsAppIntent(body: string, knownCities: readonly string[] = []): WaIntent {
  const raw = body.trim();
  const command = parseCommand(raw);
  // "confirm 1" or "book a doctor" are not commands: holds are long ids, times are ISO.
  if (command?.kind === "confirm" && command.holdId.length >= 8) return command;
  if (command?.kind === "book" && /^\d{4}-\d{2}-\d{2}T/.test(command.startsAt)) return command;
  const t = normalizeWaText(raw);
  if (!t) return { kind: "unknown", text: "" };
  if (MENU_WORDS.has(t) || t === "0") return { kind: "menu" };
  if (YES_WORDS.has(t) || t === "i will come" || t === "confirm") return { kind: "yes" };
  if (NO_WORDS.has(t) || t === "not coming") return { kind: "no" };
  if (VISIT_PHRASES.has(t)) return { kind: "visits" };
  if (SUPPORT_PHRASES.has(t)) return { kind: "support" };
  if (t === "3" || t === "cancel" || t === "cancel visit" || t === "cancel a visit" || t === "cancel appointment") {
    return { kind: "cancel_list" };
  }
  const pick = /^cancel(?:\s+(?:visit|appointment|no|number))?\s+(\d{1,2})$/.exec(t);
  if (pick) return { kind: "cancel_pick", index: Number(pick[1]) };
  if (t === "1" || t === "find" || t === "find a doctor" || t === "find doctor") return { kind: "find", query: "", city: null };
  if (/^(?:please\s+)?(?:find|search|show|looking for|look for)\b/.test(t)) {
    const { query, city } = extractCity(stripFindPrefix(t), knownCities);
    return { kind: "find", query, city };
  }
  const { query, city } = extractCity(t, knownCities);
  if (city && query) return { kind: "find", query: stripFindPrefix(query), city };
  if (DOCTORISH.test(t)) return { kind: "find", query: stripFindPrefix(t), city: null };
  return { kind: "unknown", text: t };
}

// ── phones ──────────────────────────────────────────────────────────────

/** "+91XXXXXXXXXX" for Indian mobiles, "+<digits>" for other full numbers, else null. */
export function normalizeWaPhone(raw: string): string | null {
  const cleaned = raw.replace(/^whatsapp:/i, "").trim();
  const local = indianMobileLocalDigits(cleaned);
  if (/^[6-9]\d{9}$/.test(local)) return `+91${local}`;
  const digits = cleaned.replace(/\D/g, "");
  if (cleaned.startsWith("+") && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

/** Ways the same number may be stored on a user (+91…, 91…, 10 digits, 0…). */
export function phoneLookupVariants(raw: string): string[] {
  const e164 = normalizeWaPhone(raw);
  if (!e164) return [];
  if (e164.startsWith("+91") && e164.length === 13) {
    const local = e164.slice(3);
    return [e164, `91${local}`, local, `0${local}`, `+91 ${local}`];
  }
  return [e164, e164.slice(1)];
}

/** "••••1234" for logs and the admin list. */
export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 4 ? `••••${digits.slice(-4)}` : "••••";
}

// ── conversation state (kept in WhatsAppInboundEvent.status) ─────────────

export const WA_STATE_TTL_MS = 30 * 60_000;

export type WaState =
  | { kind: "await_city"; query: string }
  | { kind: "await_query" }
  | { kind: "await_cancel"; ids: string[] }
  | null;

export function encodeWaState(state: NonNullable<WaState>): string {
  if (state.kind === "await_city") return `AWAIT_CITY:${state.query.slice(0, 80)}`;
  if (state.kind === "await_query") return "AWAIT_QUERY";
  return `AWAIT_CANCEL:${state.ids.slice(0, 5).join(",")}`;
}

export function decodeWaState(status: string | null | undefined): WaState {
  if (!status) return null;
  if (status === "AWAIT_QUERY") return { kind: "await_query" };
  if (status.startsWith("AWAIT_CITY:")) return { kind: "await_city", query: status.slice("AWAIT_CITY:".length) };
  if (status.startsWith("AWAIT_CANCEL:")) {
    const ids = status.slice("AWAIT_CANCEL:".length).split(",").filter((s) => /^[a-z0-9]{8,40}$/i.test(s));
    return ids.length ? { kind: "await_cancel", ids } : null;
  }
  return null;
}

/** Display status for admin ("AWAIT_CITY:dentist" → "Waiting for city"). */
export function waStatusLabel(status: string): string {
  if (status.startsWith("AWAIT_CITY")) return "Waiting for city";
  if (status === "AWAIT_QUERY") return "Waiting for problem";
  if (status.startsWith("AWAIT_CANCEL")) return "Waiting for choice";
  return status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
}

// ── replies (short, plain, no emoji) ───────────────────────────────────

export function waMenuText(platform = "Docbook"): string {
  return [
    `${platform}: how can we help?`,
    "1 Find a doctor",
    "2 My visits",
    "3 Cancel a visit",
    "4 Talk to support",
    "Reply with a number.",
  ].join("\n");
}

export function waHelpText(): string {
  return 'Sorry, I did not get that. Reply MENU to see options, or try "find dentist in Pune".';
}

export type WaDoctorLine = {
  name: string;
  speciality: string | null;
  feeLabel: string | null;
  nextLabel: string | null;
  link: string;
};

export function formatWaDoctors(doctors: readonly WaDoctorLine[], heading: string): string {
  const lines = doctors.map((d, i) =>
    [
      `${i + 1}. ${d.name}${d.speciality ? `, ${d.speciality}` : ""}`,
      [d.feeLabel ? `Fee ${d.feeLabel}` : null, d.nextLabel ? `Next: ${d.nextLabel}` : null].filter(Boolean).join(". "),
      `Book: ${d.link}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return [heading, ...lines].join("\n\n");
}

export type WaVisitLine = { when: string; doctor: string; forName: string | null; link: string };

export function formatWaVisits(visits: readonly WaVisitLine[], opts: { numbered?: boolean; heading: string; footer?: string }): string {
  const lines = visits.map(
    (v, i) =>
      `${opts.numbered ? `${i + 1}. ` : ""}${v.when} with ${v.doctor}${v.forName ? ` (for ${v.forName})` : ""}\n${v.link}`,
  );
  return [opts.heading, ...lines, ...(opts.footer ? [opts.footer] : [])].join("\n\n");
}

/** Visits a patient can see or cancel on WhatsApp: upcoming and still active. */
export function isUpcomingActive(a: { status: string; startsAt: Date }, now: Date): boolean {
  return ["CONFIRMED", "PENDING_CONFIRMATION", "CHECKED_IN"].includes(a.status) && a.startsAt.getTime() > now.getTime();
}
