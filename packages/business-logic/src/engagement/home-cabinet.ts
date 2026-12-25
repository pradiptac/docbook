import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString, istMinuteOfDay } from "./dates";
import { notifyUser } from "./inbox";

/**
 * Plan E3: the household's medicine cabinet. What is kept at home, when it
 * expires, and whether a new prescription asks for something already there.
 */

export const MAX_CABINET_ITEMS = 100;
export const EXPIRY_SOON_DAYS = 30;
export const CABINET_FORMS = [
  "tablet",
  "capsule",
  "syrup",
  "drops",
  "cream",
  "inhaler",
  "injection",
  "other",
] as const;
export type CabinetForm = (typeof CABINET_FORMS)[number];

const DAY = 86_400_000;

export type CabinetStatus = "expired" | "soon" | "ok" | "unknown";

/** Words that describe the pack, not the medicine. */
const NOISE = new Set([
  "tab",
  "tabs",
  "tablet",
  "tablets",
  "cap",
  "caps",
  "capsule",
  "capsules",
  "syp",
  "syrup",
  "susp",
  "suspension",
  "inj",
  "injection",
  "drop",
  "drops",
  "cream",
  "gel",
  "oint",
  "ointment",
  "inhaler",
  "spray",
  "sr",
  "er",
  "xr",
  "cr",
  "mr",
  "od",
  "ds",
  "forte",
  "plus",
  "mg",
  "ml",
  "mcg",
  "g",
  "iu",
]);

/**
 * The name reduced to what identifies the medicine: lower case, no strength,
 * no pack words. "Dolo 650 Tab" and "DOLO-650 tablets" both give "dolo".
 */
export function medicineKey(name: string): string {
  const words = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((w) => w && !NOISE.has(w) && !/^\d/.test(w));
  return words.join(" ");
}

/** True when two names are the same medicine for "you may already have this". */
export function sameMedicine(a: string, b: string): boolean {
  const ka = medicineKey(a);
  const kb = medicineKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  // Brand names often carry a variant word ("Pan D", "Crocin Advance"): the first word decides
  // when it is a distinctive one (4+ letters).
  const fa = ka.split(" ")[0]!;
  const fb = kb.split(" ")[0]!;
  return fa.length >= 4 && fa === fb;
}

/**
 * Expiry as typed: "2027-03" (strip month/year: usable through the end of that
 * month) or "2027-03-15". Returns the first day it may no longer be used.
 */
export function parseExpiry(raw: unknown): Date | null {
  if (raw == null || raw === "") return null;
  if (typeof raw !== "string")
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Expiry should be a month and year.",
      400,
    );
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(raw.trim());
  if (!m)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Expiry should be a month and year.",
      400,
    );
  const y = Number(m[1]);
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12 || y < 2000 || y > 2100) {
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      "Expiry should be a month and year.",
      400,
    );
  }
  if (m[3]) {
    const d = Number(m[3]);
    const at = new Date(Date.UTC(y, mo - 1, d));
    if (at.getUTCMonth() !== mo - 1)
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        "That date does not exist.",
        400,
      );
    return new Date(at.getTime() + DAY);
  }
  return new Date(Date.UTC(y, mo, 1));
}

export function cabinetStatus(
  expiresOn: Date | null,
  now = new Date(),
): { status: CabinetStatus; daysLeft: number | null } {
  if (!expiresOn) return { status: "unknown", daysLeft: null };
  const today = dateOnly(istDateString(now)).getTime();
  const daysLeft = Math.round((expiresOn.getTime() - today) / DAY);
  if (daysLeft <= 0) return { status: "expired", daysLeft };
  return { status: daysLeft <= EXPIRY_SOON_DAYS ? "soon" : "ok", daysLeft };
}

export type CabinetItem = {
  id: string;
  name: string;
  strength: string | null;
  form: string | null;
  quantity: string | null;
  note: string | null;
  /** First day it may no longer be used (yyyy-mm-dd). */
  expiresOn: string | null;
  /** Last usable day (yyyy-mm-dd), for display. */
  usableUntil: string | null;
  status: CabinetStatus;
  daysLeft: number | null;
};

type Row = {
  id: string;
  name: string;
  strength: string | null;
  form: string | null;
  quantity: string | null;
  note: string | null;
  expiresOn: Date | null;
};

function toItem(r: Row, now: Date): CabinetItem {
  const s = cabinetStatus(r.expiresOn, now);
  return {
    id: r.id,
    name: r.name,
    strength: r.strength,
    form: r.form,
    quantity: r.quantity,
    note: r.note,
    expiresOn: r.expiresOn ? r.expiresOn.toISOString().slice(0, 10) : null,
    usableUntil: r.expiresOn
      ? new Date(r.expiresOn.getTime() - DAY).toISOString().slice(0, 10)
      : null,
    ...s,
  };
}

const ORDER: Record<CabinetStatus, number> = {
  expired: 0,
  soon: 1,
  ok: 2,
  unknown: 3,
};

export async function listCabinet(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const rows = await db.homeMedicine.findMany({
    where: { userId },
    orderBy: [{ expiresOn: "asc" }, { name: "asc" }],
    take: MAX_CABINET_ITEMS,
  });
  const items = rows
    .map((r) => toItem(r, now))
    .sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  return {
    items,
    counts: {
      total: items.length,
      expired: items.filter((i) => i.status === "expired").length,
      soon: items.filter((i) => i.status === "soon").length,
    },
    forms: CABINET_FORMS,
  };
}

function text(v: unknown, max: number, label: string): string | null {
  if (v == null) return null;
  if (typeof v !== "string")
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `${label} should be text.`,
      400,
    );
  const t = v.trim().replace(/\s+/g, " ");
  if (t.length > max)
    throw new AuthorizationError(
      "VALIDATION_ERROR",
      `Keep ${label.toLowerCase()} under ${max} characters.`,
      400,
    );
  return t || null;
}

export type CabinetInput = {
  name?: unknown;
  strength?: unknown;
  form?: unknown;
  quantity?: unknown;
  expiresOn?: unknown;
  note?: unknown;
};

function cleanInput(input: CabinetInput, partial: boolean) {
  const data: {
    name?: string;
    strength?: string | null;
    form?: string | null;
    quantity?: string | null;
    expiresOn?: Date | null;
    note?: string | null;
  } = {};
  if (!partial || input.name !== undefined) {
    const name = text(input.name, 80, "Name");
    if (!name || name.length < 2)
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        "Write the medicine name.",
        400,
      );
    data.name = name;
  }
  if (!partial || input.strength !== undefined)
    data.strength = text(input.strength, 30, "Strength");
  if (!partial || input.form !== undefined) {
    const f = text(input.form, 20, "Form")?.toLowerCase() ?? null;
    if (f && !(CABINET_FORMS as readonly string[]).includes(f)) {
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        "Pick a form from the list.",
        400,
      );
    }
    data.form = f;
  }
  if (!partial || input.quantity !== undefined)
    data.quantity = text(input.quantity, 30, "Quantity");
  if (!partial || input.expiresOn !== undefined)
    data.expiresOn = parseExpiry(input.expiresOn);
  if (!partial || input.note !== undefined)
    data.note = text(input.note, 200, "Note");
  return data;
}

export async function addCabinetItem(
  db: PrismaClient,
  userId: string,
  input: CabinetInput,
  now = new Date(),
) {
  const data = cleanInput(input, false);
  const count = await db.homeMedicine.count({ where: { userId } });
  if (count >= MAX_CABINET_ITEMS) {
    throw new AuthorizationError(
      "CABINET_FULL",
      `You can keep up to ${MAX_CABINET_ITEMS} medicines here. Remove old ones first.`,
      409,
    );
  }
  await db.homeMedicine.create({ data: { ...data, name: data.name!, userId } });
  return listCabinet(db, userId, now);
}

export async function updateCabinetItem(
  db: PrismaClient,
  userId: string,
  id: string,
  input: CabinetInput,
  now = new Date(),
) {
  const data = cleanInput(input, true);
  const res = await db.homeMedicine.updateMany({
    where: { id, userId },
    // A new expiry date earns a fresh reminder.
    data: {
      ...data,
      ...(data.expiresOn !== undefined ? { expiryNotifiedAt: null } : {}),
    },
  });
  if (!res.count)
    throw new AuthorizationError("NOT_FOUND", "Medicine not found.", 404);
  return listCabinet(db, userId, now);
}

export async function removeCabinetItem(
  db: PrismaClient,
  userId: string,
  id: string,
  now = new Date(),
) {
  const res = await db.homeMedicine.deleteMany({ where: { id, userId } });
  if (!res.count)
    throw new AuthorizationError("NOT_FOUND", "Medicine not found.", 404);
  return listCabinet(db, userId, now);
}

/** Clear every expired medicine in one go (after the patient has thrown them out). */
export async function removeExpiredCabinetItems(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  await db.homeMedicine.deleteMany({
    where: { userId, expiresOn: { lte: dateOnly(istDateString(now)) } },
  });
  return listCabinet(db, userId, now);
}

export type AlreadyHave = {
  name: string;
  status: CabinetStatus;
  usableUntil: string | null;
  quantity: string | null;
};

/**
 * For each prescribed medicine name, what the household already keeps at home.
 * Keys are the names as given.
 */
export async function alreadyHaveAtHome(
  db: PrismaClient,
  userId: string,
  names: string[],
  now = new Date(),
): Promise<Record<string, AlreadyHave>> {
  if (!names.length) return {};
  const rows = await db.homeMedicine.findMany({
    where: { userId },
    take: MAX_CABINET_ITEMS,
  });
  const out: Record<string, AlreadyHave> = {};
  for (const n of names) {
    const hits = rows
      .filter((r) => sameMedicine(n, r.name))
      .map((r) => toItem(r, now));
    if (!hits.length) continue;
    // Prefer one that can still be used, the longest-lasting first.
    const best =
      hits
        .filter((h) => h.status !== "expired")
        .sort((a, b) => (b.daysLeft ?? 1e9) - (a.daysLeft ?? 1e9))[0] ??
      hits[0]!;
    out[n] = {
      name: best.name,
      status: best.status,
      usableUntil: best.usableUntil,
      quantity: best.quantity,
    };
  }
  return out;
}

function ddmmyyyy(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Once a day after 9 am IST: one notice per household for medicines that
 * expire within 30 days (or have just expired) and have not been mentioned.
 */
export async function sendCabinetExpiryAlerts(
  db: PrismaClient,
  now = new Date(),
) {
  if (istMinuteOfDay(now) < 9 * 60) return { cabinetExpiry: 0 };
  const today = dateOnly(istDateString(now));
  const horizon = new Date(today.getTime() + EXPIRY_SOON_DAYS * DAY);
  const rows = await db.homeMedicine.findMany({
    where: {
      expiryNotifiedAt: null,
      expiresOn: {
        not: null,
        lte: horizon,
        gt: new Date(today.getTime() - 7 * DAY),
      },
    },
    orderBy: { expiresOn: "asc" },
    take: 500,
    select: { id: true, userId: true, name: true, expiresOn: true },
  });
  const byUser = new Map<string, typeof rows>();
  for (const r of rows)
    byUser.set(r.userId, [...(byUser.get(r.userId) ?? []), r]);
  let sent = 0;
  for (const [userId, items] of byUser) {
    const first = items[0]!;
    const until = ddmmyyyy(
      new Date(first.expiresOn!.getTime() - DAY).toISOString().slice(0, 10),
    );
    const expired = first.expiresOn!.getTime() <= today.getTime();
    await notifyUser(
      db,
      {
        userId,
        kind: "health",
        title:
          items.length === 1
            ? `${first.name} at home ${expired ? "has expired" : `expires soon (use by ${until})`}`
            : `${items.length} medicines at home expire soon`,
        body:
          items.length === 1
            ? expired
              ? "Please do not take it. Throw it away safely and remove it from your medicine cabinet."
              : "Use it before then, or plan to replace it."
            : `${items
                .slice(0, 3)
                .map((i) => i.name)
                .join(
                  ", ",
                )}${items.length > 3 ? " and more" : ""}. Check your medicine cabinet.`,
        href: "/patient/medicines#cabinet",
      },
      { push: true, now },
    );
    await db.homeMedicine.updateMany({
      where: { id: { in: items.map((i) => i.id) } },
      data: { expiryNotifiedAt: now },
    });
    sent += 1;
  }
  return { cabinetExpiry: sent };
}
