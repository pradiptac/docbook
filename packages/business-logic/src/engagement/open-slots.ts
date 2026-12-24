import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { listAvailableSlots } from "../appointments/service";
import {
  buildWaitlistBookPath,
  notifyWaitlistSlotAvailable,
} from "../notifications/service";
import { istDateString } from "./dates";
import { notifyUser } from "./inbox";
import { recallList, type RecallScope } from "./recall";

/**
 * Fill empty slots: free times over the next few days per doctor, with the
 * patients waiting for that day and how many are on the recall list, so the
 * desk can offer a slot to the right person in one tap.
 */

type Target = {
  doctorProfileId: string;
  slug: string;
  name: string;
  associationId?: string;
};

async function targets(
  db: PrismaClient,
  scope: RecallScope,
): Promise<Target[]> {
  const name = (d: { displayName: string | null; user: { name: string } }) =>
    d.displayName?.trim() || d.user.name;
  if ("doctorProfileId" in scope) {
    const d = await db.doctorProfile.findUniqueOrThrow({
      where: { id: scope.doctorProfileId },
      select: {
        id: true,
        slug: true,
        displayName: true,
        user: { select: { name: true } },
      },
    });
    return [{ doctorProfileId: d.id, slug: d.slug, name: name(d) }];
  }
  const assocs = await db.clinicDoctorAssociation.findMany({
    where: { clinicId: scope.clinicId, status: "ACTIVE" },
    select: {
      id: true,
      doctor: {
        select: {
          id: true,
          slug: true,
          displayName: true,
          user: { select: { name: true } },
        },
      },
    },
    take: 50,
  });
  return assocs.map((a) => ({
    doctorProfileId: a.doctor.id,
    slug: a.doctor.slug,
    name: name(a.doctor),
    associationId: a.id,
  }));
}

export type OpenSlotDay = {
  doctorName: string;
  doctorSlug: string;
  associationId: string | null;
  date: string;
  free: number;
  slots: string[];
  waitlist: Array<{
    id: string;
    patientName: string;
    offeredAt: string | null;
    offeredFor: string | null;
  }>;
  recallCount: number;
};

export async function openSlots(
  db: PrismaClient,
  scope: RecallScope,
  now = new Date(),
  days = 3,
): Promise<OpenSlotDay[]> {
  const list = await targets(db, scope);
  const recall = await recallList(db, scope, { now }).catch(() => []);
  const recallBy = new Map<string, number>();
  for (const r of recall)
    recallBy.set(r.doctorSlug, (recallBy.get(r.doctorSlug) ?? 0) + 1);
  const soon = now.getTime() + 30 * 60_000;
  const out: OpenSlotDay[] = [];
  for (const t of list) {
    for (let i = 0; i < days; i++) {
      const date = istDateString(now, i);
      const avail = await listAvailableSlots(db, {
        doctorSlug: t.slug,
        date,
        associationId: t.associationId,
      }).catch(() => null);
      const slots = (avail?.slots ?? [])
        .map((s) => s.startsAt)
        .filter((s) => new Date(s).getTime() > soon);
      if (!slots.length) continue;
      const wl = await db.appointmentWaitlist.findMany({
        where: {
          doctorProfileId: t.doctorProfileId,
          preferredDate: new Date(`${date}T00:00:00Z`),
          ...(t.associationId
            ? {
                OR: [
                  { associationId: null },
                  { associationId: t.associationId },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "asc" },
        take: 20,
        select: {
          id: true,
          notifiedAt: true,
          startsAtPref: true,
          patient: { select: { name: true } },
        },
      });
      out.push({
        doctorName: t.name,
        doctorSlug: t.slug,
        associationId: t.associationId ?? null,
        date,
        free: slots.length,
        slots,
        waitlist: wl.map((w) => ({
          id: w.id,
          patientName: w.patient.name,
          offeredAt: w.notifiedAt?.toISOString() ?? null,
          offeredFor:
            w.notifiedAt && w.startsAtPref
              ? w.startsAtPref.toISOString()
              : null,
        })),
        recallCount: recallBy.get(t.slug) ?? 0,
      });
    }
  }
  return out;
}

/** Offer one free slot to a waitlisted patient: inbox, push, SMS and email with a one-tap booking link. */
export async function offerSlot(
  db: PrismaClient,
  scope: RecallScope,
  input: { waitlistId?: unknown; startsAt?: unknown },
  now = new Date(),
) {
  const entry = await db.appointmentWaitlist.findUnique({
    where: { id: String(input.waitlistId ?? "") },
    select: {
      id: true,
      patientUserId: true,
      doctorProfileId: true,
      practiceLocationId: true,
      doctor: {
        select: {
          slug: true,
          displayName: true,
          user: { select: { name: true } },
        },
      },
    },
  });
  const all = await targets(db, scope);
  const target = entry
    ? all.find((t) => t.doctorProfileId === entry.doctorProfileId)
    : undefined;
  if (!entry || !target)
    throw new AuthorizationError("NOT_FOUND", "Waitlist entry not found.", 404);
  const startsAt = new Date(String(input.startsAt ?? ""));
  if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < now.getTime()) {
    throw new AuthorizationError("VALIDATION_ERROR", "Pick a free time.", 400);
  }
  const date = istDateString(startsAt);
  const avail = await listAvailableSlots(db, {
    doctorSlug: target.slug,
    date,
    associationId: target.associationId,
  }).catch(() => null);
  if (
    !avail?.slots.some(
      (s) => new Date(s.startsAt).getTime() === startsAt.getTime(),
    )
  ) {
    throw new AuthorizationError(
      "CONFLICT",
      "That time was just taken. Pick another.",
      409,
    );
  }
  const doctor = {
    slug: entry.doctor.slug,
    displayName: entry.doctor.displayName ?? entry.doctor.user.name,
  };
  await notifyWaitlistSlotAvailable(db, {
    patientUserId: entry.patientUserId,
    doctor,
    startsAt,
    waitlistId: entry.id,
    practiceLocationId: avail.practiceLocationId,
    associationId: avail.associationId,
  });
  const path = buildWaitlistBookPath({
    doctorSlug: doctor.slug,
    startsAt,
    practiceLocationId: avail.practiceLocationId,
    associationId: avail.associationId,
    waitlistId: entry.id,
  });
  const when = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(startsAt);
  await notifyUser(
    db,
    {
      userId: entry.patientUserId,
      kind: "appointment",
      title: `A slot opened with ${doctor.displayName}`,
      body: `${when}. Tap to book it before someone else does.`,
      href: path,
    },
    { now, push: false },
  );
  await db.appointmentWaitlist.update({
    where: { id: entry.id },
    data: { notifiedAt: now, startsAtPref: startsAt },
  });
  return {
    offeredAt: now.toISOString(),
    startsAt: startsAt.toISOString(),
    path,
  };
}
