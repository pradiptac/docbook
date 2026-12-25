import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { assertCaregiver } from "./caregivers";
import { notifyUser } from "./inbox";
import { medicineDashboard } from "./medicines";

/**
 * Plan H1: Simple mode. Bigger text, stronger contrast, a short menu and four
 * big buttons on Home (book, medicines, next visit, call the clinic). Saved on
 * the patient's account so it follows them to any device; a caregiver with an
 * active link can switch it for the person they help.
 */

export type SimpleModeState = { on: boolean; by: "self" | "caregiver" | null };

export async function getSimpleMode(
  db: PrismaClient,
  userId: string,
): Promise<SimpleModeState> {
  const p = await db.patientProfile.findUnique({
    where: { userId },
    select: { simpleMode: true, simpleModeBy: true },
  });
  return {
    on: p?.simpleMode ?? false,
    by: (p?.simpleModeBy as SimpleModeState["by"]) ?? null,
  };
}

async function writeSimpleMode(
  db: PrismaClient,
  userId: string,
  on: boolean,
  by: "self" | "caregiver",
) {
  await db.patientProfile.upsert({
    where: { userId },
    update: { simpleMode: on, simpleModeBy: by },
    create: { userId, simpleMode: on, simpleModeBy: by },
  });
}

export async function setSimpleMode(
  db: PrismaClient,
  userId: string,
  on: boolean,
): Promise<SimpleModeState> {
  await writeSimpleMode(db, userId, on, "self");
  return { on, by: "self" };
}

/** A caregiver switches simple mode for the person they help; that person is told and can switch it back. */
export async function setSimpleModeForParent(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  on: boolean,
): Promise<SimpleModeState & { name: string }> {
  const { patient } = await assertCaregiver(db, caregiverUserId, linkId);
  const before = await getSimpleMode(db, patient.id);
  await writeSimpleMode(db, patient.id, on, "caregiver");
  if (before.on !== on) {
    const helper = await db.user.findUnique({
      where: { id: caregiverUserId },
      select: { name: true },
    });
    const who = helper?.name?.trim() || "Your caregiver";
    await notifyUser(db, {
      userId: patient.id,
      kind: "system",
      title: on
        ? `${who} turned on Simple mode for you`
        : `${who} turned off Simple mode for you`,
      body: on
        ? "Bigger text and four big buttons on your Home page. You can change this in Settings."
        : "Your Home page is back to the full view. You can change this in Settings.",
      href: "/patient/account#simple",
    }).catch(() => undefined);
  }
  return { on, by: "caregiver", name: patient.name };
}

export type SimpleHome = {
  nextVisit: {
    id: string;
    doctorName: string;
    forName: string | null;
    startsAt: string;
    place: string | null;
    video: boolean;
  } | null;
  /** The clinic to call: from the next visit, else the most recent one with a number. */
  call: { phone: string; place: string } | null;
  doses: { left: number; total: number; nextTime: string | null };
};

const visitSelect = {
  id: true,
  startsAt: true,
  modality: true,
  familyMember: { select: { fullName: true } },
  doctor: { select: { displayName: true, user: { select: { name: true } } } },
  practiceLocation: { select: { name: true, contactPhone: true } },
  clinicBranch: {
    select: {
      name: true,
      contactPhone: true,
      clinic: { select: { name: true } },
    },
  },
} as const;

type VisitRow = {
  practiceLocation: { name: string; contactPhone: string | null } | null;
  clinicBranch: {
    name: string;
    contactPhone: string | null;
    clinic: { name: string };
  } | null;
};

/** Where the visit is and the number to call, if the place has one. */
export function placeAndPhone(v: VisitRow): {
  place: string | null;
  phone: string | null;
} {
  if (v.clinicBranch) {
    const place =
      v.clinicBranch.clinic.name === v.clinicBranch.name
        ? v.clinicBranch.name
        : `${v.clinicBranch.clinic.name}, ${v.clinicBranch.name}`;
    return { place, phone: v.clinicBranch.contactPhone?.trim() || null };
  }
  if (v.practiceLocation)
    return {
      place: v.practiceLocation.name,
      phone: v.practiceLocation.contactPhone?.trim() || null,
    };
  return { place: null, phone: null };
}

export async function simpleHome(
  db: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<SimpleHome> {
  const [next, recent, meds] = await Promise.all([
    db.appointment.findFirst({
      where: {
        patientUserId: userId,
        startsAt: { gte: new Date(now.getTime() - 2 * 3_600_000) },
        status: {
          in: [
            "CONFIRMED",
            "PENDING_CONFIRMATION",
            "CHECKED_IN",
            "IN_CONSULTATION",
          ],
        },
      },
      orderBy: { startsAt: "asc" },
      select: visitSelect,
    }),
    db.appointment.findMany({
      where: {
        patientUserId: userId,
        startsAt: { lt: now },
        status: {
          in: ["COMPLETED", "CHECKED_IN", "IN_CONSULTATION", "CONFIRMED"],
        },
        modality: "IN_PERSON",
      },
      orderBy: { startsAt: "desc" },
      take: 10,
      select: visitSelect,
    }),
    medicineDashboard(db, userId, now).catch(() => null),
  ]);

  let call: SimpleHome["call"] = null;
  for (const v of next ? [next, ...recent] : recent) {
    const p = placeAndPhone(v);
    if (p.phone) {
      call = { phone: p.phone, place: p.place ?? "your clinic" };
      break;
    }
  }

  const today = meds?.today ?? [];
  const open = today.filter(
    (d) => d.status === "due" || d.status === "upcoming",
  );
  return {
    nextVisit: next
      ? {
          id: next.id,
          doctorName: next.doctor.displayName?.trim() || next.doctor.user.name,
          forName: next.familyMember?.fullName ?? null,
          startsAt: next.startsAt.toISOString(),
          place: placeAndPhone(next).place,
          video: next.modality === "TELEMEDICINE",
        }
      : null,
    call,
    doses: {
      left: open.length,
      total: today.length,
      nextTime: open[0]?.time ?? null,
    },
  };
}

/** Body check for the settings route: `{ on: boolean }`. */
export function readSimpleModeBody(b: Record<string, unknown>): boolean {
  if (typeof b.on !== "boolean")
    throw new AuthorizationError("VALIDATION_ERROR", "Say on or off.", 400);
  return b.on;
}
