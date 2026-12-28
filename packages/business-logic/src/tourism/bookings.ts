import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getLabsConfig } from "../labs/config";
import { isUniqueViolation } from "../offers/lock";
import {
  denyTourismAction,
  lockOpenTourismCase,
  lockTourismCase,
  notFound,
  requireTourismAccess,
} from "./access";
import { assertTourismOn } from "./config";
import { recordTourismEvent } from "./events";
import { requestChanged } from "./request-rules";
import { requirePatientRequest } from "./requests";

/*
 * The patient's real bookings on a case. Booking itself happens on the normal
 * pages; this only points at the result. Nothing here writes to an appointment
 * or a lab booking, and nothing about one is copied.
 */

export type TourismBookingDto = {
  kind: "appointment" | "lab";
  /** The booking's own status, read now. */
  status: string;
  startsAt: string;
  endsAt: string;
  providerName: string;
  /** Clinic of an appointment, when there is one. */
  place: string | null;
};

/** Time, place, provider and status. No reasons, notes, tests or results. */
const APPOINTMENT_SELECT = {
  id: true,
  patientUserId: true,
  status: true,
  startsAt: true,
  endsAt: true,
  doctor: { select: { displayName: true, user: { select: { name: true } } } },
  clinicBranch: { select: { clinic: { select: { name: true } } } },
} satisfies Prisma.AppointmentSelect;

const LAB_SELECT = {
  id: true,
  patientUserId: true,
  status: true,
  slotStart: true,
  slotEnd: true,
  clinic: { select: { name: true } },
} satisfies Prisma.LabBookingSelect;

const fromAppointment = (
  a: Prisma.AppointmentGetPayload<{ select: typeof APPOINTMENT_SELECT }>,
): TourismBookingDto => ({
  kind: "appointment",
  status: a.status,
  startsAt: a.startsAt.toISOString(),
  endsAt: a.endsAt.toISOString(),
  providerName: a.doctor.displayName?.trim() || a.doctor.user.name,
  place: a.clinicBranch?.clinic.name ?? null,
});

const fromLab = (
  b: Prisma.LabBookingGetPayload<{ select: typeof LAB_SELECT }>,
): TourismBookingDto => ({
  kind: "lab",
  status: b.status,
  startsAt: b.slotStart.toISOString(),
  endsAt: b.slotEnd.toISOString(),
  providerName: b.clinic.name,
  place: null,
});

export type TourismLinkedBooking = TourismBookingDto & {
  linkId: string;
  /** The provider request it was added for. */
  requestId: string | null;
};

/** The bookings linked to a case, live. Helpers without health details get none. */
export async function listTourismBookings(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
): Promise<TourismLinkedBooking[]> {
  const { row, access } = await requireTourismAccess(db, viewerUserId, caseId);
  return access.seesHealthDetails ? readBookings(db, row) : [];
}

/** Without an access rule: the caller decides what of it may be shown. */
export async function readBookings(
  db: PrismaClient,
  row: { id: string; patientUserId: string },
): Promise<TourismLinkedBooking[]> {
  const links = await db.tourismBookingLink.findMany({
    where: { caseId: row.id },
    select: {
      id: true,
      requestId: true,
      appointment: { select: APPOINTMENT_SELECT },
      labBooking: { select: LAB_SELECT },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return links
    .flatMap(({ id, requestId, appointment: a, labBooking: b }) => {
      if (a?.patientUserId === row.patientUserId)
        return [{ linkId: id, requestId, ...fromAppointment(a) }];
      if (b?.patientUserId === row.patientUserId)
        return [{ linkId: id, requestId, ...fromLab(b) }];
      return [];
    })
    .sort((x, y) => x.startsAt.localeCompare(y.startsAt));
}

/** The chosen request, or an answer that it is not chosen. */
async function chosenRequest(
  db: PrismaClient | Prisma.TransactionClient,
  requestId: string,
) {
  const request = await db.tourismProviderRequest.findUniqueOrThrow({
    where: { id: requestId },
    select: {
      status: true,
      kind: true,
      doctorProfileId: true,
      clinicId: true,
    },
  });
  if (request.status !== "CHOSEN") requestChanged();
  return request;
}

/** The patient's own upcoming booking with this provider: no family members'. */
async function linkableWhere(
  db: PrismaClient | Prisma.TransactionClient,
  patientUserId: string,
  request: Awaited<ReturnType<typeof chosenRequest>>,
  now: Date,
) {
  const self = await db.patientFamilyMember.findMany({
    where: { relationship: "SELF", patientProfile: { userId: patientUserId } },
    select: { id: true },
  });
  const own = {
    patientUserId,
    OR: [
      { familyMemberId: null },
      { familyMemberId: { in: self.map((m) => m.id) } },
    ],
  };
  return {
    lab: {
      ...own,
      clinicId: request.clinicId ?? "",
      status: "BOOKED",
      slotStart: { gt: now },
    } satisfies Prisma.LabBookingWhereInput,
    appointment: {
      ...own,
      ...(request.kind === "DOCTOR"
        ? { doctorProfileId: request.doctorProfileId ?? "" }
        : { clinicBranch: { clinicId: request.clinicId ?? "" } }),
      status: { in: ["PENDING_CONFIRMATION", "CONFIRMED"] },
      startsAt: { gt: now },
    } satisfies Prisma.AppointmentWhereInput,
  };
}

export type TourismBookingChoice = TourismBookingDto & { id: string };
/** A normal booking page: of a doctor, or of one of the lab's tests. */
export type TourismBookingPage = { name: string; href: string };

/**
 * For a chosen provider: the normal pages where the patient can book, and their
 * own upcoming bookings there that are not on a case yet.
 */
export async function getTourismBookingChoices(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  now = new Date(),
): Promise<{ bookings: TourismBookingChoice[]; pages: TourismBookingPage[] }> {
  await requirePatientRequest(db, patientUserId, requestId);
  const request = await chosenRequest(db, requestId);
  const where = await linkableWhere(db, patientUserId, request, now);
  const free = { tourismLink: { is: null } };
  if (request.kind === "LAB") {
    const { labsEnabled } = await getLabsConfig(db);
    const [bookings, tests] = await Promise.all([
      db.labBooking.findMany({
        where: { AND: [where.lab, free] },
        select: LAB_SELECT,
        orderBy: { slotStart: "asc" },
        take: 50,
      }),
      labsEnabled
        ? db.labTest.findMany({
            where: {
              clinicId: request.clinicId ?? "",
              isActive: true,
              clinic: { isLab: true, isSandbox: false, isDemo: false },
            },
            select: { name: true, slug: true },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
            take: 100,
          })
        : [],
    ]);
    return {
      bookings: bookings.map((b) => ({ id: b.id, ...fromLab(b) })),
      pages: tests.map((x) => ({ name: x.name, href: `/lab-tests/${x.slug}` })),
    };
  }
  const active = {
    status: "ACTIVE",
    permissions: { canReceiveBookings: true },
  } as const;
  const [bookings, doctors] = await Promise.all([
    db.appointment.findMany({
      where: { AND: [where.appointment, free] },
      select: APPOINTMENT_SELECT,
      orderBy: { startsAt: "asc" },
      take: 50,
    }),
    // The same doctors for whom /book/<slug> exists.
    db.doctorProfile.findMany({
      where: {
        verificationStatus: "APPROVED",
        ...(request.kind === "DOCTOR"
          ? {
              id: request.doctorProfileId ?? "",
              OR: [
                { locations: { some: {} } },
                { associations: { some: active } },
              ],
            }
          : {
              associations: {
                some: { ...active, clinicId: request.clinicId ?? "" },
              },
            }),
      },
      select: {
        slug: true,
        displayName: true,
        user: { select: { name: true } },
      },
      orderBy: { displayName: "asc" },
      take: 100,
    }),
  ]);
  return {
    bookings: bookings.map((a) => ({ id: a.id, ...fromAppointment(a) })),
    pages: doctors.map((d) => ({
      name: d.displayName?.trim() || d.user.name,
      href: `/book/${d.slug}`,
    })),
  };
}

function alreadyLinked(): never {
  throw new AuthorizationError(
    "ALREADY_LINKED",
    "This booking is already on another request.",
    409,
  );
}

/** Show an existing booking on the case. A booking is on one case at most. */
export async function linkTourismBooking(
  db: PrismaClient,
  patientUserId: string,
  requestId: string,
  bookingId: string,
  now = new Date(),
): Promise<{ linkId: string }> {
  const row = await requirePatientRequest(db, patientUserId, requestId);
  try {
    return await db.$transaction(async (tx) => {
      await lockOpenTourismCase(tx, row.id);
      const request = await chosenRequest(tx, requestId);
      const lab = request.kind === "LAB";
      const to = lab
        ? { labBookingId: bookingId }
        : { appointmentId: bookingId };
      const where = await linkableWhere(tx, patientUserId, request, now);
      const booking = lab
        ? await tx.labBooking.findFirst({
            where: { AND: [{ id: bookingId }, where.lab] },
            select: { id: true },
          })
        : await tx.appointment.findFirst({
            where: { AND: [{ id: bookingId }, where.appointment] },
            select: { id: true },
          });
      if (!booking) {
        throw new AuthorizationError(
          "BOOKING_NOT_FOUND",
          "Choose one of your upcoming bookings with them.",
          404,
        );
      }
      const before = await tx.tourismBookingLink.findFirst({
        where: to,
        select: { id: true, caseId: true },
      });
      if (before?.caseId === row.id) return { linkId: before.id };
      if (before) alreadyLinked();
      const link = await tx.tourismBookingLink.create({
        data: { ...to, caseId: row.id, requestId },
        select: { id: true },
      });
      await recordTourismEvent(tx, {
        caseId: row.id,
        actorUserId: patientUserId,
        type: "booking_linked",
        data: { linkId: link.id, kind: lab ? "lab" : "appointment" },
        visibility: "PATIENT",
      });
      return { linkId: link.id };
    });
  } catch (error) {
    // Two cases of the same patient at once: the unique index decides.
    if (isUniqueViolation(error)) alreadyLinked();
    throw error;
  }
}

/** Take a booking off the case. The booking itself does not change. */
export async function unlinkTourismBooking(
  db: PrismaClient,
  patientUserId: string,
  linkId: string,
): Promise<{ ok: true }> {
  await assertTourismOn(db);
  const link = await db.tourismBookingLink.findUnique({
    where: { id: linkId },
    select: { caseId: true, labBookingId: true },
  });
  if (!link) notFound();
  const { access } = await requireTourismAccess(db, patientUserId, link.caseId);
  if (access.actor !== "patient") denyTourismAction();
  await db.$transaction(async (tx) => {
    await lockTourismCase(tx, link.caseId);
    const { count } = await tx.tourismBookingLink.deleteMany({
      where: { id: linkId },
    });
    if (count === 0) return;
    await recordTourismEvent(tx, {
      caseId: link.caseId,
      actorUserId: patientUserId,
      type: "booking_unlinked",
      data: { linkId, kind: link.labBookingId ? "lab" : "appointment" },
      visibility: "PATIENT",
    });
  });
  return { ok: true };
}
