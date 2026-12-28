import type { Prisma, PrismaClient } from "@docbook/database";
import type { MessageKey } from "@docbook/i18n";
import { addInboxItem } from "../engagement/inbox";
import { serverTranslator, userLocale } from "../users/locale";
import { TOURISM_CLINIC_STAFF } from "./access";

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
} as const satisfies Record<string, { title: MessageKey; body: MessageKey }>;

/** Doctors at a clinic told about a share; above this many, nobody is. */
export const TOURISM_CLINIC_NOTICE_MAX = 5;

export const tourismPatientHref = (caseId: string) =>
  `/patient/medical-tourism/${caseId}`;
export const TOURISM_DOCTOR_HREF = "/doctor/shared-records";
/** The people of a clinic or lab told about a request, owners first. */
export const TOURISM_REQUEST_NOTICE_MAX = 5;
export const tourismDeskHref = (caseId: string) =>
  `/coordinator/tourism/${caseId}`;

/**
 * In-app inbox only: no push, email, SMS or WhatsApp. The wording names the
 * reference and nothing about the treatment. Call it after the change is
 * committed; it never throws.
 */
export async function sendTourismNotice(
  db: PrismaClient,
  userId: string,
  kind: keyof typeof NOTICES,
  c: { id: string; reference: string },
): Promise<void> {
  const user = await db.user
    .findUnique({ where: { id: userId }, select: { preferredLocale: true } })
    .catch(() => null);
  if (!user) return;
  const t = serverTranslator(userLocale(user.preferredLocale));
  const params = { reference: c.reference };
  const forStaff = kind.endsWith("ForStaff");
  await addInboxItem(db, {
    userId,
    kind: "system",
    title: t(NOTICES[kind].title, params),
    body: t(NOTICES[kind].body, params),
    href: forStaff ? tourismDeskHref(c.id) : tourismPatientHref(c.id),
  });
}

/**
 * Tells the named doctor, or the verified doctors of a small clinic, that a
 * patient shared records. In a large clinic it would be noise to most of them;
 * the page is in every one's menu either way. Owners and staff cannot open the
 * records and are not told. No patient, record or purpose in the words.
 * In-app inbox only; call it after the change is committed; it never throws.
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
      select: { user: { select: { id: true, preferredLocale: true } } },
      take: TOURISM_CLINIC_NOTICE_MAX + 1,
    })
    .catch(() => []);
  if (doctors.length > TOURISM_CLINIC_NOTICE_MAX) return;
  await Promise.all(
    doctors.map(({ user }) => {
      const t = serverTranslator(userLocale(user.preferredLocale));
      return addInboxItem(db, {
        userId: user.id,
        kind: "system",
        title: t("server.tourismSharedTitle"),
        body: t("server.tourismSharedBody"),
        href: TOURISM_DOCTOR_HREF,
      });
    }),
  );
}

/**
 * Tells the doctor, or up to five people of the clinic or lab who may answer
 * (owners first), that a travel care request waits for them. The wording has no
 * patient, treatment or reference in it. As above: inbox only, after the change
 * is committed, never throws.
 */
export async function noticeTourismRequest(
  db: PrismaClient,
  to: { doctorProfileId: string | null; clinicId: string | null },
): Promise<void> {
  const person = { select: { id: true, preferredLocale: true } } as const;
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
    users.map(({ user }) => {
      const t = serverTranslator(userLocale(user.preferredLocale));
      return addInboxItem(db, {
        userId: user.id,
        kind: "system",
        title: t("server.tourismRequestTitle"),
        body: t("server.tourismRequestBody"),
        href: to.doctorProfileId
          ? "/doctor/travel-requests"
          : "/clinic/travel-requests",
      });
    }),
  );
}

/**
 * Tells the owner of a travel business that something waits: a request, an
 * answer, a choice, or a decision about the business itself. The words say
 * nothing about the patient or the trip. Inbox only, after the commit, never
 * throws.
 */
export async function noticeTourismPartner(
  db: PrismaClient,
  ownerUserId: string,
  kind: "request" | "changed" | "review",
): Promise<void> {
  const user = await db.user
    .findUnique({
      where: { id: ownerUserId },
      select: { preferredLocale: true },
    })
    .catch(() => null);
  if (!user) return;
  const t = serverTranslator(userLocale(user.preferredLocale));
  const [title, body] = (
    {
      request: ["server.tourismPartnerAskTitle", "server.tourismPartnerAskBody"],
      changed: [
        "server.tourismPartnerNewsTitle",
        "server.tourismPartnerNewsBody",
      ],
      review: [
        "server.tourismPartnerReviewTitle",
        "server.tourismPartnerReviewBody",
      ],
    } as const satisfies Record<string, readonly [MessageKey, MessageKey]>
  )[kind];
  await addInboxItem(db, {
    userId: ownerUserId,
    kind: "system",
    title: t(title),
    body: t(body),
    href:
      kind === "review"
        ? "/partner/tourism/business"
        : "/partner/tourism",
  });
}
