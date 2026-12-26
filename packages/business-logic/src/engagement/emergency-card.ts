import { randomBytes } from "node:crypto";
import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { assertFamilyMemberOwned } from "../patients/family";
import { istDateString } from "./dates";
import { notifyUser } from "./inbox";
import { breatheEmergencyFacts } from "./breathe-rewards";

/**
 * Plan D1: an emergency card per person (the account holder or a family
 * member). A QR link opens it without signing in, showing only what a
 * paramedic or a stranger needs: blood group, allergies, conditions,
 * current medicines and who to call.
 */

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export const COMMON_CONDITIONS = [
  "Diabetes",
  "High blood pressure",
  "Asthma",
  "Heart disease",
  "Epilepsy",
  "Thyroid",
  "Kidney disease",
  "COPD",
  "Pregnant",
  "On blood thinners",
] as const;

export type EmergencyContact = {
  name: string;
  relation: string;
  phone: string;
};

const subjectKey = (ownerUserId: string, familyMemberId: string | null) =>
  `${ownerUserId}:${familyMemberId ?? "self"}`;

/** Lowercase hex: the site lowercases any path with capitals. */
const newToken = () => randomBytes(16).toString("hex");

/** Pure: keep up to 3 contacts with a name and a 10–13 digit phone. */
export function cleanContacts(raw: unknown): EmergencyContact[] {
  if (!Array.isArray(raw)) return [];
  const out: EmergencyContact[] = [];
  for (const c of raw) {
    if (!c || typeof c !== "object") continue;
    const o = c as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 60) : "";
    const relation =
      typeof o.relation === "string" ? o.relation.trim().slice(0, 30) : "";
    const phone =
      typeof o.phone === "string" ? o.phone.replace(/[^\d+]/g, "") : "";
    if (!name && !phone) continue;
    if (!name) fail("VALIDATION_ERROR", "Add a name for each contact.");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13)
      fail("VALIDATION_ERROR", `Check the phone number for ${name}.`);
    out.push({ name, relation, phone });
    if (out.length === 3) break;
  }
  return out;
}

/** Pure: age in whole years on `today` (YYYY-MM-DD). */
export function ageOn(
  dob: Date | null | undefined,
  today: string,
): number | null {
  if (!dob) return null;
  const d = dob.toISOString().slice(0, 10);
  const [y, m, dd] = today.split("-").map(Number) as [number, number, number];
  const [by, bm, bd] = d.split("-").map(Number) as [number, number, number];
  let age = y - by;
  if (m < bm || (m === bm && dd < bd)) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

type CardRow = {
  id: string;
  familyMemberId: string | null;
  bloodGroup: string | null;
  conditions: string[];
  contacts: Prisma.JsonValue;
  notes: string | null;
  token: string;
  enabled: boolean;
  viewCount: number;
  lastViewedAt: Date | null;
  updatedAt: Date;
};

async function facts(
  db: PrismaClient,
  ownerUserId: string,
  familyMemberId: string | null,
) {
  const [profile, meds] = await Promise.all([
    db.patientHealthProfile.findUnique({
      where: { subjectKey: subjectKey(ownerUserId, familyMemberId) },
      select: { allergies: true, dateOfBirth: true, pregnancy: true },
    }),
    db.medicineReminder.findMany({
      where: { userId: ownerUserId, familyMemberId, active: true },
      orderBy: { createdAt: "asc" },
      take: 12,
      select: { medicineName: true, dosage: true },
    }),
  ]);
  return {
    allergies: profile?.allergies ?? [],
    dateOfBirth: profile?.dateOfBirth ?? null,
    pregnancy: profile?.pregnancy ?? null,
    medicines: [
      ...new Set(
        meds.map((m) =>
          // "Dolo 650" with dosage "650 mg" reads "Dolo 650", not "Dolo 650 650 mg".
          !m.dosage ||
          m.medicineName
            .toLowerCase()
            .includes(m.dosage.toLowerCase().replace(/\s*mg$/, ""))
            ? m.medicineName
            : `${m.medicineName} ${m.dosage}`,
        ),
      ),
    ],
  };
}

/** Every person on the account, with their card (or an empty one to fill in). */
export async function listEmergencyCards(
  db: PrismaClient,
  ownerUserId: string,
  now = new Date(),
) {
  const [user, members, cards] = await Promise.all([
    db.user.findUnique({ where: { id: ownerUserId }, select: { name: true } }),
    db.patientFamilyMember.findMany({
      where: {
        patientProfile: { userId: ownerUserId },
        relationship: { not: "SELF" },
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        fullName: true,
        relationship: true,
        dateOfBirth: true,
      },
    }),
    db.emergencyCard.findMany({ where: { ownerUserId } }),
  ]);
  const byKey = new Map(
    cards.map((c) => [c.familyMemberId ?? "self", c as CardRow]),
  );
  const today = istDateString(now);
  const people = [
    {
      familyMemberId: null as string | null,
      name: user?.name ?? "You",
      relationship: "SELF",
      dob: null as Date | null,
    },
    ...members.map((m) => ({
      familyMemberId: m.id,
      name: m.fullName,
      relationship: m.relationship,
      dob: m.dateOfBirth,
    })),
  ];
  return Promise.all(
    people.map(async (p) => {
      const c = byKey.get(p.familyMemberId ?? "self") ?? null;
      const f = await facts(db, ownerUserId, p.familyMemberId);
      return {
        familyMemberId: p.familyMemberId,
        name: p.name,
        relationship: p.relationship,
        age: ageOn(f.dateOfBirth ?? p.dob, today),
        allergies: f.allergies,
        medicines: f.medicines,
        card: c
          ? {
              bloodGroup: c.bloodGroup,
              conditions: c.conditions,
              contacts: cleanContactsLoose(c.contacts),
              notes: c.notes,
              token: c.token,
              enabled: c.enabled,
              viewCount: c.viewCount,
              lastViewedAt: c.lastViewedAt?.toISOString() ?? null,
              updatedAt: c.updatedAt.toISOString(),
            }
          : null,
      };
    }),
  );
}
export type EmergencyPerson = Awaited<
  ReturnType<typeof listEmergencyCards>
>[number];

/** Stored contacts, read back without throwing. */
function cleanContactsLoose(v: Prisma.JsonValue): EmergencyContact[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((c) => {
    if (!c || typeof c !== "object" || Array.isArray(c)) return [];
    const o = c as Record<string, unknown>;
    return typeof o.name === "string" && typeof o.phone === "string"
      ? [
          {
            name: o.name,
            relation: typeof o.relation === "string" ? o.relation : "",
            phone: o.phone,
          },
        ]
      : [];
  });
}

/** Create or update one person's card. */
export async function saveEmergencyCard(
  db: PrismaClient,
  ownerUserId: string,
  raw: Record<string, unknown>,
) {
  const familyMemberId =
    typeof raw.familyMemberId === "string" && raw.familyMemberId
      ? raw.familyMemberId
      : null;
  if (familyMemberId)
    await assertFamilyMemberOwned(db, ownerUserId, familyMemberId);
  const bloodGroup =
    typeof raw.bloodGroup === "string" &&
    (BLOOD_GROUPS as readonly string[]).includes(raw.bloodGroup)
      ? raw.bloodGroup
      : null;
  const conditions = Array.isArray(raw.conditions)
    ? [
        ...new Set(
          raw.conditions
            .filter((c): c is string => typeof c === "string")
            .map((c) => c.trim().slice(0, 40))
            .filter(Boolean),
        ),
      ].slice(0, 12)
    : [];
  const contacts = cleanContacts(raw.contacts);
  const notes =
    typeof raw.notes === "string"
      ? raw.notes.trim().slice(0, 300) || null
      : null;
  const enabled = typeof raw.enabled === "boolean" ? raw.enabled : true;
  const key = subjectKey(ownerUserId, familyMemberId);
  const data = {
    bloodGroup,
    conditions,
    contacts: contacts as unknown as Prisma.InputJsonValue,
    notes,
    enabled,
  };
  const row = await db.emergencyCard.upsert({
    where: { subjectKey: key },
    create: {
      ownerUserId,
      familyMemberId,
      subjectKey: key,
      token: newToken(),
      ...data,
    },
    update: data,
  });
  return { token: row.token, enabled: row.enabled };
}

/** A new link; the old QR code stops working. */
export async function rotateEmergencyLink(
  db: PrismaClient,
  ownerUserId: string,
  familyMemberId: string | null,
) {
  const r = await db.emergencyCard.updateMany({
    where: { subjectKey: subjectKey(ownerUserId, familyMemberId) },
    data: { token: newToken(), viewCount: 0, lastViewedAt: null },
  });
  if (!r.count) fail("NOT_FOUND", "Save the card first.", 404);
  const row = await db.emergencyCard.findUnique({
    where: { subjectKey: subjectKey(ownerUserId, familyMemberId) },
    select: { token: true },
  });
  return { token: row!.token };
}

/** Tell the owner when the card is opened, at most once in this many hours. */
const VIEW_NOTICE_HOURS = 6;

/** The public view behind the QR code. Null when the link is unknown or turned off. */
export async function openEmergencyCard(
  db: PrismaClient,
  token: string,
  now = new Date(),
) {
  if (!/^[0-9a-f]{32}$/.test(token)) return null;
  const c = await db.emergencyCard.findUnique({ where: { token } });
  if (!c || !c.enabled) return null;
  const [user, member, f, breathing] = await Promise.all([
    db.user.findUnique({
      where: { id: c.ownerUserId },
      select: { name: true },
    }),
    c.familyMemberId
      ? db.patientFamilyMember.findUnique({
          where: { id: c.familyMemberId },
          select: { fullName: true, dateOfBirth: true },
        })
      : Promise.resolve(null),
    facts(db, c.ownerUserId, c.familyMemberId),
    // Plan O3: the account holder's breathing plan, if they have one.
    c.familyMemberId
      ? Promise.resolve(null)
      : breatheEmergencyFacts(db, c.ownerUserId),
  ]);
  if (c.familyMemberId && !member) return null;
  const quiet =
    c.lastViewedAt &&
    now.getTime() - c.lastViewedAt.getTime() < VIEW_NOTICE_HOURS * 3_600_000;
  await db.emergencyCard.update({
    where: { id: c.id },
    data: { viewCount: { increment: 1 }, lastViewedAt: now },
  });
  const name = member?.fullName ?? user?.name ?? "Patient";
  if (!quiet)
    await notifyUser(
      db,
      {
        userId: c.ownerUserId,
        kind: "appointment",
        title: "Emergency card opened",
        body: `Someone opened ${c.familyMemberId ? `${name}'s` : "your"} emergency card. If this wasn't expected, check on them or make a new link.`,
        href: "/patient/emergency",
      },
      { now, push: true },
    ).catch(() => undefined);
  return {
    name,
    age: ageOn(
      f.dateOfBirth ?? member?.dateOfBirth ?? null,
      istDateString(now),
    ),
    bloodGroup: c.bloodGroup,
    allergies: f.allergies,
    conditions: [
      ...c.conditions,
      ...(f.pregnancy === "pregnant" && !c.conditions.includes("Pregnant")
        ? ["Pregnant"]
        : []),
    ],
    medicines: f.medicines,
    contacts: cleanContactsLoose(c.contacts),
    notes: c.notes,
    breathing,
    updatedAt: c.updatedAt.toISOString(),
  };
}
export type EmergencyCardView = NonNullable<
  Awaited<ReturnType<typeof openEmergencyCard>>
>;
