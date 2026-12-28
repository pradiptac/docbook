import type { Prisma, PrismaClient } from "@docbook/database";
import {
  revokeGrantInTx,
  TOURISM_CONSENT_INCLUDE,
  toTourismConsentDto,
} from "./consents";
import { getTourismConfig } from "./config";
import { settleTourismFee } from "./fee";
import {
  recordTourismEvent,
  TOURISM_DOCTOR_NAME,
  tourismDoctorName,
} from "./events";
import { isTourismCaseOpen, type TourismStatus } from "./lifecycle";
import { TOURISM_MOMENTS } from "./reminders";
import {
  toPartnerQuestionDto,
  toPartnerText,
  toQuoteDto,
} from "./partner-requests";
import {
  closeTourismPartnerRequests,
  NO_PHONE,
  TOURISM_OPEN_PARTNER_STATUSES,
} from "./partner-rules";
import { auditTourismPartner } from "./partners";
import { closeTourismRequests } from "./request-rules";
import {
  requestProviderName,
  TOURISM_REQUEST_INCLUDE,
  toOptionDto,
  toQuestionDto,
  toRequestText,
} from "./requests";

/*
 * Data export and erasure for medical tourism, called from privacy/service.ts.
 * Neither looks at the switch: the rights hold while the feature is off.
 */

const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;

/** Their own cases and travel business, or null when there are neither. */
export async function exportTourismData(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const [mine, partner, helping] = await Promise.all([
    exportCases(db, userId, now),
    exportPartner(db, userId, now),
    exportHelping(db, userId),
  ]);
  if (!mine && !partner && !helping.length) return null;
  return {
    ...(mine ?? { cases: [] }),
    ...(helping.length ? { helpingWith: helping } : {}),
    ...(partner ? { partnerBusiness: partner } : {}),
  };
}

/** Trips of other people they help with: their own part, nothing of the patient. */
async function exportHelping(db: PrismaClient, userId: string) {
  const rows = await db.tourismCaseMember.findMany({
    where: { userId, acceptedAt: { not: null } },
    select: {
      role: true,
      state: true,
      acceptedAt: true,
      removedAt: true,
      case: { select: { reference: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((m) => ({
    reference: m.case.reference,
    role: m.role,
    state: m.state,
    acceptedAt: m.acceptedAt?.toISOString() ?? null,
    endedAt: m.removedAt?.toISOString() ?? null,
  }));
}

const partnerWork = {
  questions: { orderBy: { askedAt: "asc" } },
  // Every quote, also those replaced or taken back.
  quotes: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.TourismPartnerRequestInclude;

type PartnerWork = Prisma.TourismPartnerRequestGetPayload<{
  include: typeof partnerWork;
}>;

const toQuotes = (r: PartnerWork, now: Date) =>
  r.quotes.map((q) => ({
    ...toQuoteDto(q, now),
    endedAt: q.endedAt?.toISOString() ?? null,
  }));

const toProgress = (r: PartnerWork) => ({
  progress: r.progress,
  progressAt: r.progressAt?.toISOString() ?? null,
  bookingReference: r.bookingReference,
  cannotReason: r.cannotReason,
});

/**
 * The business and what they wrote for it. The text of a request and the
 * answers are the patient's, so they are not in the partner's copy.
 */
async function exportPartner(db: PrismaClient, userId: string, now: Date) {
  const p = await db.tourismPartner.findUnique({
    where: { ownerUserId: userId },
    include: {
      documents: { orderBy: { createdAt: "asc" } },
      requests: {
        // Never sent: they do not know of it, and should not from here.
        where: { approvedAt: { not: null } },
        include: partnerWork,
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!p) return null;
  return {
    type: p.type,
    status: p.status,
    businessName: p.businessName,
    contactName: p.contactName,
    phone: p.phone,
    email: p.email,
    cities: p.cities,
    languages: p.languages,
    about: p.about,
    registration: p.registration,
    submittedAt: p.submittedAt?.toISOString() ?? null,
    decidedAt: p.decidedAt?.toISOString() ?? null,
    reason: p.reason,
    createdAt: p.createdAt.toISOString(),
    documents: p.documents.map((d) => ({
      kind: d.kind,
      fileName: d.fileName,
      sizeBytes: d.sizeBytes,
      createdAt: d.createdAt.toISOString(),
    })),
    requests: p.requests.map((r) => ({
      reference: r.reference,
      service: r.service,
      ...toProgress(r),
      questionsAsked: r.questions.map((q) => q.question),
      quotes: toQuotes(r, now),
    })),
  };
}

/** The patient's own cases, or null when there are none. */
async function exportCases(db: PrismaClient, userId: string, now: Date) {
  const cases = await db.tourismCase.findMany({
    where: { patientUserId: userId },
    include: {
      // As in listTourismMembers: an unanswered invitation would show that
      // the account exists.
      members: {
        where: { acceptedAt: { not: null } },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
      consents: {
        include: TOURISM_CONSENT_INCLUDE,
        orderBy: { grantedAt: "asc" },
      },
      events: {
        where: { visibility: "PATIENT" },
        include: { actor: { select: TOURISM_DOCTOR_NAME } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
      // Not on any patient screen, but they are personal data about the
      // patient, so a data copy has them. Without who wrote them.
      notes: {
        where: { body: { not: null } },
        orderBy: { createdAt: "asc" },
      },
      inviteLinks: { orderBy: { createdAt: "asc" } },
      requests: {
        include: {
          ...TOURISM_REQUEST_INCLUDE,
          // Every estimate, also those replaced or taken back.
          options: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      },
      bookings: { orderBy: { createdAt: "asc" } },
      partnerAsks: {
        include: {
          ...partnerWork,
          partner: { select: { businessName: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      itinerary: { orderBy: [{ startsAt: "asc" }, { id: "asc" }] },
      fees: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "asc" },
  });
  if (!cases.length) return null;
  const { enabled } = await getTourismConfig(db);
  return {
    cases: cases.map((c) => ({
      reference: c.reference,
      status: c.status,
      treatmentInterest: c.treatmentInterest,
      destinationCity: c.destinationCity,
      destinationCountry: c.destinationCountry,
      travelFrom: day(c.travelFrom),
      travelTo: day(c.travelTo),
      partySize: c.partySize,
      preferredLanguage: c.preferredLanguage,
      homeCountry: c.homeCountry,
      accessibilityNeeds: c.accessibilityNeeds,
      summary: c.summary,
      contactPhone: c.contactPhone,
      contactEmail: c.contactEmail,
      nextStep: c.nextAction,
      nextStepDue: day(c.nextActionDue),
      markedUrgent: c.urgent,
      closureReason: c.closureReason,
      closedAt: c.closedAt?.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
      members: c.members.map((m) => ({
        name: m.user.name,
        role: m.role,
        state: m.state,
        seesDocuments: m.seesDocuments,
        acceptedAt: m.acceptedAt?.toISOString() ?? null,
        removedAt: m.removedAt?.toISOString() ?? null,
      })),
      consents: c.consents.map((g) => toTourismConsentDto(g, enabled)),
      events: c.events.map((e) => ({
        type: e.type,
        data: e.data,
        byYou: e.actorUserId === userId,
        ...(e.type === "record_opened"
          ? { openedBy: tourismDoctorName(e.actor) }
          : {}),
        createdAt: e.createdAt.toISOString(),
      })),
      inviteLinks: c.inviteLinks.map((l) => ({
        role: l.role,
        createdAt: l.createdAt.toISOString(),
        expiresAt: l.expiresAt.toISOString(),
        usedAt: l.usedAt?.toISOString() ?? null,
        withdrawnAt: l.withdrawnAt?.toISOString() ?? null,
      })),
      staffNotes: c.notes.map((n) => ({
        text: n.body,
        createdAt: n.createdAt.toISOString(),
      })),
      providerRequests: c.requests.map((r) => ({
        ...toRequestText(r),
        kind: r.kind,
        provider: requestProviderName(r),
        status: r.status,
        recordsWanted: r.recordsWanted,
        createdAt: r.createdAt.toISOString(),
        approvedAt: r.approvedAt?.toISOString() ?? null,
        approvedTextVersion: r.approvedTextVersion,
        approvedLanguage: r.approvedLanguage,
        visibleUntil: r.visibleUntil?.toISOString() ?? null,
        decidedAt: r.decidedAt?.toISOString() ?? null,
        questions: r.questions.map(toQuestionDto),
        estimates: r.options.map((o) => ({
          ...toOptionDto(o, now),
          endedAt: o.endedAt?.toISOString() ?? null,
        })),
      })),
      // Which bookings; nothing of them is stored here.
      linkedBookings: c.bookings.map((b) => ({
        appointmentId: b.appointmentId,
        labBookingId: b.labBookingId,
        linkedAt: b.createdAt.toISOString(),
      })),
      partnerRequests: c.partnerAsks.map((r) => ({
        ...toPartnerText(r),
        partner: r.partner.businessName,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        approvedAt: r.approvedAt?.toISOString() ?? null,
        approvedTextVersion: r.approvedTextVersion,
        approvedLanguage: r.approvedLanguage,
        visibleUntil: r.visibleUntil?.toISOString() ?? null,
        decidedAt: r.decidedAt?.toISOString() ?? null,
        sharedPhone: r.sharedPhone,
        phoneSharedAt: r.phoneSharedAt?.toISOString() ?? null,
        phoneTextVersion: r.phoneTextVersion,
        phoneTextLanguage: r.phoneTextLanguage,
        ...toProgress(r),
        questions: r.questions.map(toPartnerQuestionDto),
        quotes: toQuotes(r, now),
      })),
      // What they agreed to. The payments, invoices and refunds are with the others.
      coordinationFees: c.fees.map((f) => ({
        state: f.state,
        feePaise: f.feePaise,
        gstPaise: f.gstPaise,
        gstRateBps: f.gstRateBps,
        totalPaise: f.totalPaise,
        refundNewPct: f.refundNewPct,
        refundPlanningPct: f.refundPlanningPct,
        refundConfirmedPct: f.refundConfirmedPct,
        textVersion: f.textVersion,
        textLanguage: f.textLanguage,
        agreedAt: f.agreedAt.toISOString(),
        paidAt: f.paidAt?.toISOString() ?? null,
        refundDuePaise: f.refundDuePaise,
      })),
      tripPlan: c.itinerary.map((i) => ({
        type: i.type,
        status: i.status,
        title: i.title,
        place: i.place,
        note: i.note,
        startsAt: i.startsAt.toISOString(),
        startZone: i.startZone,
        endsAt: i.endsAt?.toISOString() ?? null,
        endZone: i.endZone,
      })),
    })),
  };
}

/**
 * Part of the erasure transaction. Ends sharing, cancels open cases, blanks
 * what the person wrote, what staff wrote about them and their travel details,
 * stops invitation links and ends memberships. Requests to providers are closed
 * and blanked; questions, answers, estimates and links to bookings are deleted.
 * Requests to travel partners are closed and blanked with their questions and
 * the free text partners wrote about how it went; the
 * quotes stay, as they are the partner's own business. The trip plan is deleted.
 * A travel business of theirs is ended and blanked, see erasePartner.
 * The other bare rows, the timeline and the audit log stay.
 *
 * Returns the files to delete once the transaction is committed.
 */
export async function eraseTourismData(
  tx: Prisma.TransactionClient,
  userId: string,
  actorUserId: string,
  now = new Date(),
): Promise<{ partnerId: string; objectKey: string }[]> {
  // Row locks: a consent or invitation being added right now either finishes
  // first (and is undone below) or finds the case cancelled.
  const cases = await tx.$queryRaw<
    {
      id: string;
      status: TourismStatus;
      pausedFrom: TourismStatus | null;
    }[]
  >`
    SELECT "id", "status"::text AS "status",
      "pausedFromStatus"::text AS "pausedFrom" FROM "tourism_case"
    WHERE "patientUserId" = ${userId} ORDER BY "id" FOR UPDATE`;

  const grants = await tx.tourismConsentGrant.findMany({
    where: { patientUserId: userId, revokedAt: null, expiresAt: { gt: now } },
    select: { id: true, caseId: true },
  });
  for (const g of grants) await revokeGrantInTx(tx, g, actorUserId, now);

  for (const c of cases) {
    const open = isTourismCaseOpen(c.status);
    // As if they had cancelled; the sweep sends what goes back. The fee and
    // its payment stay, like every other payment.
    if (open) {
      await settleTourismFee(
        tx,
        c.id,
        { from: c, to: "CANCELLED", byStaff: false },
        now,
      );
    }
    await tx.tourismCase.update({
      where: { id: c.id },
      data: {
        ...(open
          ? { status: "CANCELLED", pausedFromStatus: null, closedAt: now }
          : {}),
        treatmentInterest: null,
        destinationCity: null,
        travelFrom: null,
        travelTo: null,
        partySize: 1,
        preferredLanguage: null,
        homeCountry: null,
        accessibilityNeeds: null,
        summary: null,
        closureReason: null,
        contactPhone: null,
        contactEmail: null,
        nextAction: null,
        nextActionDue: null,
        urgent: false,
      },
    });
    await tx.tourismCaseNote.updateMany({
      where: { caseId: c.id },
      data: { body: null },
    });
    await tx.tourismInviteLink.updateMany({
      where: { caseId: c.id, usedAt: null, withdrawnAt: null },
      data: { withdrawnAt: now },
    });
    await closeTourismRequests(tx, c.id, actorUserId, now);
    const ofCase = { request: { caseId: c.id } };
    await tx.tourismProviderQuestion.deleteMany({ where: ofCase });
    await tx.tourismProviderOption.deleteMany({ where: ofCase });
    await tx.tourismBookingLink.deleteMany({ where: { caseId: c.id } });
    await tx.tourismProviderRequest.updateMany({
      where: { caseId: c.id },
      data: {
        treatment: null,
        message: null,
        travelFrom: null,
        travelTo: null,
        preferredLanguage: null,
      },
    });
    await closeTourismPartnerRequests(tx, c.id, actorUserId, now);
    await tx.tourismPartnerQuestion.deleteMany({ where: ofCase });
    await tx.tourismPartnerRequest.updateMany({
      where: { caseId: c.id },
      data: {
        city: null,
        dateFrom: null,
        dateTo: null,
        travellers: null,
        language: null,
        message: null,
        accessibilityNeeds: null,
        // Free text of the partner about this trip.
        cannotReason: null,
        bookingReference: null,
      },
    });
    await tx.tourismItineraryItem.deleteMany({ where: { caseId: c.id } });
    if (open) {
      await recordTourismEvent(tx, {
        caseId: c.id,
        actorUserId,
        type: "status_changed",
        data: { from: c.status, to: "CANCELLED" },
        visibility: "PATIENT",
      });
    }
    await recordTourismEvent(tx, {
      caseId: c.id,
      actorUserId,
      type: "details_erased",
      data: {},
      visibility: "PATIENT",
    });
  }

  // Their place on other people's cases, and everyone's place on theirs.
  const members = await tx.tourismCaseMember.findMany({
    where: {
      state: { in: ["INVITED", "ACCEPTED"] },
      OR: [{ userId }, { case: { patientUserId: userId } }],
    },
    select: { id: true, caseId: true, role: true, acceptedAt: true },
  });
  for (const m of members) {
    await tx.tourismCaseMember.update({
      where: { id: m.id },
      data: { state: "REMOVED", removedAt: now },
    });
    await recordTourismEvent(tx, {
      caseId: m.caseId,
      actorUserId,
      type: "member_removed",
      data: { memberId: m.id, role: m.role },
      visibility: m.acceptedAt ? "PATIENT" : "STAFF",
    });
  }

  // Which reminders were sent, by case, request and booking time.
  await tx.patientMoment.deleteMany({ where: { userId, ...TOURISM_MOMENTS } });
  // Rows of helpers and staff name the case and its travel dates.
  for (const { id } of cases) {
    await tx.patientMoment.deleteMany({
      where: { AND: [TOURISM_MOMENTS, { key: { contains: `:${id}:` } }] },
    });
    await tx.patientMoment.deleteMany({
      where: { AND: [TOURISM_MOMENTS, { key: { endsWith: `:${id}` } }] },
    });
  }

  return erasePartner(tx, userId, actorUserId, now);
}

/**
 * A travel business of the person: suspended for good, without its details,
 * files and free text. Prices, dates and steps stay with the patients who
 * agreed to them. Last, as it takes the partner lock after any case lock.
 */
async function erasePartner(
  tx: Prisma.TransactionClient,
  userId: string,
  actorUserId: string,
  now: Date,
): Promise<{ partnerId: string; objectKey: string }[]> {
  await tx.$executeRaw`SELECT 1 FROM "tourism_partner" WHERE "ownerUserId" = ${userId} FOR UPDATE`;
  const partner = await tx.tourismPartner.findUnique({
    where: { ownerUserId: userId },
    select: {
      id: true,
      documents: { select: { partnerId: true, objectKey: true } },
    },
  });
  if (!partner) return [];
  const { id } = partner;
  await tx.userRole.deleteMany({ where: { userId, role: "TOURISM_PARTNER" } });
  await tx.tourismPartner.update({
    where: { id },
    data: {
      status: "SUSPENDED",
      businessName: null,
      contactName: null,
      phone: null,
      email: null,
      cities: [],
      languages: [],
      about: null,
      registration: null,
      reason: null,
    },
  });
  await tx.tourismPartnerDocument.deleteMany({ where: { partnerId: id } });
  const theirs = { request: { partnerId: id } };
  await tx.tourismPartnerQuestion.deleteMany({ where: theirs });
  await tx.tourismPartnerQuote.updateMany({
    where: theirs,
    data: { included: null, notIncluded: null, cancellation: null },
  });
  await tx.tourismPartnerRequest.updateMany({
    where: { partnerId: id },
    data: { ...NO_PHONE, bookingReference: null, cannotReason: null },
  });
  await tx.tourismPartnerRequest.updateMany({
    where: {
      partnerId: id,
      status: { in: [...TOURISM_OPEN_PARTNER_STATUSES] },
    },
    data: { status: "CLOSED", decidedAt: now },
  });
  await auditTourismPartner(tx, id, actorUserId, "erased");
  return partner.documents;
}
