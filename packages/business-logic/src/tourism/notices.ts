import type { Prisma, PrismaClient } from "@docbook/database";
import type { MessageKey } from "@docbook/i18n";
import { notifyUser } from "../engagement/inbox";
import { serverTranslator, userLocale } from "../users/locale";
import { TOURISM_CLINIC_STAFF } from "./access";
import { getTourismConfig } from "./config";

const NOTICES = {
  coordinatorForPatient: {
    title: "server.tourismCoordinatorTitle",
    body: "server.tourismCoordinatorBody",
  },
  coordinatorForStaff: {
    title: "server.tourismAssignedTitle",
    body: "server.tourismAssignedBody",
  },
  status: {
    title: "server.tourismStatusTitle",
    body: "server.tourismStatusBody",
  },
  statusForStaff: {
    title: "server.tourismStatusTitle",
    body: "server.tourismStatusBody",
  },
  joined: {
    title: "server.tourismJoinedTitle",
    body: "server.tourismJoinedBody",
  },
  requestToApprove: {
    title: "server.tourismApproveTitle",
    body: "server.tourismApproveBody",
  },
  providerAnswer: {
    title: "server.tourismAnswerTitle",
    body: "server.tourismAnswerBody",
  },
  providerAnswerForStaff: {
    title: "server.tourismAnswerTitle",
    body: "server.tourismAnswerBody",
  },
  patientChoiceForStaff: {
    title: "server.tourismChoiceTitle",
    body: "server.tourismChoiceBody",
  },
  sharingForStaff: {
    title: "server.tourismSharingTitle",
    body: "server.tourismAnswerBody",
  },
  ended: {
    title: "server.tourismEndedTitle",
    body: "server.tourismAnswerBody",
  },
  endedForStaff: {
    title: "server.tourismEndedTitle",
    body: "server.tourismAnswerBody",
  },
  // From here on sent by the sweep in reminders.ts only.
  bookingForStaff: {
    title: "server.tourismBookingTitle",
    body: "server.tourismAnswerBody",
  },
  plan: {
    title: "server.tourismPlanTitle",
    body: "server.tourismAnswerBody",
  },
  planForStaff: {
    title: "server.tourismPlanTitle",
    body: "server.tourismAnswerBody",
  },
  waiting: {
    title: "server.tourismWaitingTitle",
    body: "server.tourismWaitingBody",
  },
  lateForStaff: {
    title: "server.tourismLateTitle",
    body: "server.tourismAnswerBody",
  },
  nextStepForStaff: {
    title: "server.tourismNextTitle",
    body: "server.tourismAnswerBody",
  },
  tripSoon: {
    title: "server.tourismSoonTitle",
    body: "server.tourismSoonBody",
  },
  planSoon: {
    title: "server.tourismDayTitle",
    body: "server.tourismAnswerBody",
  },
  afterTrip: {
    title: "server.tourismAfterTitle",
    body: "server.tourismAfterBody",
  },
} as const satisfies Record<string, { title: MessageKey; body: MessageKey }>;

export type TourismNoticeKind = keyof typeof NOTICES;

/** Doctors at a clinic told about a share; above this many, nobody is. */
export const TOURISM_CLINIC_NOTICE_MAX = 5;

export const tourismPatientHref = (caseId: string) =>
  `/patient/medical-tourism/${caseId}`;
export const TOURISM_DOCTOR_HREF = "/doctor/shared-records";
/** The people of a clinic or lab told about a request, owners first. */
export const TOURISM_REQUEST_NOTICE_MAX = 5;
export const tourismDeskHref = (caseId: string) =>
  `/coordinator/tourism/${caseId}`;

/* Every notice below goes to the in-app inbox and, as the user's own settings
 * and quiet hours allow, as a push to their phone. That can show on a locked
 * screen, so the words never name a treatment, a person, a provider, a hospital
 * or a partner. No email, SMS or WhatsApp. Call them after the change is
 * committed; they never throw. */

const PERSON = { id: true, email: true, preferredLocale: true } as const;
type Person = { id: string; email: string; preferredLocale: string | null };

async function tell(
  db: PrismaClient,
  user: Person,
  words: { title: MessageKey; body: MessageKey },
  href: string,
  params: Record<string, string> = {},
  now?: Date,
): Promise<void> {
  // An erased account keeps its row, see privacy/service.ts.
  if (user.email.endsWith("@erased.invalid")) return;
  const t = serverTranslator(userLocale(user.preferredLocale));
  await notifyUser(
    db,
    {
      userId: user.id,
      kind: "system",
      title: t(words.title, params),
      body: t(words.body, params),
      href,
    },
    { now },
  );
}

const findPerson = (db: PrismaClient, id: string) =>
  db.user.findUnique({ where: { id }, select: PERSON }).catch(() => null);

/** One notice about one case. It names the reference and nothing else. */
export async function sendTourismNotice(
  db: PrismaClient,
  userId: string,
  kind: TourismNoticeKind,
  c: { id: string; reference: string },
  now?: Date,
): Promise<void> {
  const user = await findPerson(db, userId);
  if (!user) return;
  await tell(
    db,
    user,
    NOTICES[kind],
    kind.endsWith("ForStaff")
      ? tourismDeskHref(c.id)
      : tourismPatientHref(c.id),
    { reference: c.reference },
    now,
  );
}

/**
 * Tells the named doctor, or the verified doctors of a small clinic, that a
 * patient shared records. In a large clinic it would be noise to most of them;
 * the page is in every one's menu either way. Owners and staff cannot open the
 * records and are not told. No patient, record or purpose in the words.
 */
export async function noticeTourismShare(
  db: PrismaClient,
  to: { doctorId: string | null; clinicId: string | null },
): Promise<void> {
  const recipient: Prisma.DoctorProfileWhereInput = to.doctorId
    ? { id: to.doctorId }
    : {
        associations: {
          some: { clinicId: to.clinicId ?? "", status: "ACTIVE" },
        },
      };
  const doctors = await db.doctorProfile
    .findMany({
      where: { AND: [{ verificationStatus: "APPROVED" }, recipient] },
      select: { user: { select: PERSON } },
      take: TOURISM_CLINIC_NOTICE_MAX + 1,
    })
    .catch(() => []);
  if (doctors.length > TOURISM_CLINIC_NOTICE_MAX) return;
  await Promise.all(
    doctors.map(({ user }) =>
      tell(
        db,
        user,
        {
          title: "server.tourismSharedTitle",
          body: "server.tourismSharedBody",
        },
        TOURISM_DOCTOR_HREF,
      ),
    ),
  );
}

/**
 * Tells the doctor, or up to five people of the clinic or lab who may answer
 * (owners first), that a travel care request waits for them. The wording has no
 * patient, treatment or reference in it.
 */
export async function noticeTourismRequest(
  db: PrismaClient,
  to: { doctorProfileId: string | null; clinicId: string | null },
): Promise<void> {
  const person = { select: PERSON } as const;
  const users = to.doctorProfileId
    ? await db.doctorProfile
        .findMany({
          where: { id: to.doctorProfileId, verificationStatus: "APPROVED" },
          select: { user: person },
        })
        .catch(() => [])
    : await db.clinicMembership
        .findMany({
          where: { clinicId: to.clinicId ?? "", ...TOURISM_CLINIC_STAFF },
          select: { user: person },
          orderBy: [{ role: "asc" }, { createdAt: "asc" }],
          take: TOURISM_REQUEST_NOTICE_MAX,
        })
        .catch(() => []);
  await Promise.all(
    users.map(({ user }) =>
      tell(
        db,
        user,
        {
          title: "server.tourismRequestTitle",
          body: "server.tourismRequestBody",
        },
        to.doctorProfileId
          ? "/doctor/travel-requests"
          : "/clinic/travel-requests",
      ),
    ),
  );
}

/** One reminder for all unanswered requests, whoever has them. */
export async function remindTourismAnswer(
  db: PrismaClient,
  userId: string,
  area: "doctor" | "clinic" | "partner",
  now: Date,
): Promise<void> {
  const user = await findPerson(db, userId);
  if (!user) return;
  await tell(
    db,
    user,
    { title: "server.tourismDueTitle", body: "server.tourismDueBody" },
    area === "partner" ? "/partner/tourism" : `/${area}/travel-requests`,
    {},
    now,
  );
}

/**
 * News about the coordination fee: no amount in the words. Money moves while the
 * switch is off too, and then the trip page is gone and the invoices are not.
 */
export async function noticeTourismFee(
  db: PrismaClient,
  userId: string,
  kind: "paid" | "refund" | "paidForStaff",
  c: { id: string; reference: string },
): Promise<void> {
  const user = await findPerson(db, userId);
  if (!user) return;
  const { enabled } = await getTourismConfig(db);
  const staff = kind === "paidForStaff";
  if (staff && !enabled) return;
  await tell(
    db,
    user,
    {
      title:
        kind === "refund"
          ? "server.tourismFeeRefundTitle"
          : staff
            ? "server.tourismFeeStaffTitle"
            : "server.tourismFeePaidTitle",
      body:
        kind === "refund"
          ? "server.tourismFeeRefundBody"
          : "server.tourismAnswerBody",
    },
    staff
      ? tourismDeskHref(c.id)
      : enabled
        ? tourismPatientHref(c.id)
        : "/patient/invoices",
    { reference: c.reference },
  );
}

/** Tells every Super Admin that a fee refund did not go through. */
export async function noticeTourismFeeCheck(db: PrismaClient): Promise<void> {
  const admins = await db.user
    .findMany({
      where: { roles: { some: { role: "SUPER_ADMIN" } } },
      select: PERSON,
    })
    .catch(() => []);
  await Promise.all(
    admins.map((user) =>
      tell(
        db,
        user,
        {
          title: "server.tourismFeeCheckTitle",
          body: "server.tourismFeeCheckBody",
        },
        "/admin/payments",
      ),
    ),
  );
}

/** Tells every Super Admin, who may review it, that an application waits. */
export async function noticeTourismApplication(
  db: PrismaClient,
  applicantUserId: string,
): Promise<void> {
  const admins = await db.user
    .findMany({
      where: {
        id: { not: applicantUserId },
        roles: { some: { role: "SUPER_ADMIN" } },
      },
      select: PERSON,
    })
    .catch(() => []);
  await Promise.all(
    admins.map((user) =>
      tell(
        db,
        user,
        {
          title: "server.tourismApplicationTitle",
          body: "server.tourismApplicationBody",
        },
        "/admin/travel-partners",
      ),
    ),
  );
}

/**
 * Tells the owner of a travel business that something waits: a request, an
 * answer, a choice, or a decision about the business itself. The words say
 * nothing about the patient or the trip.
 */
export async function noticeTourismPartner(
  db: PrismaClient,
  ownerUserId: string,
  kind: "request" | "changed" | "review",
): Promise<void> {
  const user = await findPerson(db, ownerUserId);
  if (!user) return;
  const words = {
    request: {
      title: "server.tourismPartnerAskTitle",
      body: "server.tourismPartnerAskBody",
    },
    changed: {
      title: "server.tourismPartnerNewsTitle",
      body: "server.tourismPartnerNewsBody",
    },
    review: {
      title: "server.tourismPartnerReviewTitle",
      body: "server.tourismPartnerReviewBody",
    },
  } as const satisfies Record<string, { title: MessageKey; body: MessageKey }>;
  await tell(
    db,
    user,
    words[kind],
    kind === "review" ? "/partner/tourism/business" : "/partner/tourism",
  );
}
