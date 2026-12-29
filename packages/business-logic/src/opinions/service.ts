import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getSystemSetting } from "../settings/service";
import { getPaymentProvider, type PaymentProvider } from "../payments/provider";
import { notifyUser } from "../engagement/inbox";
import { formatIstDate } from "../utils/date-format";

/**
 * Written second opinion: a patient sends one doctor a question and their own
 * reports, pays the doctor's price, and gets a written answer within the reply
 * time. If the doctor declines or doesn't answer in time, the patient gets a
 * full refund. The doctor only sees the reports chosen for the question.
 */

export const OPINION_QUESTION_MAX = 2000;
export const OPINION_ANSWER_MAX = 4000;
export const OPINION_MAX_RECORDS = 10;
const UNPAID_TTL_MS = 30 * 60_000;

function fail(code: string, message: string, status: number): never {
  throw new AuthorizationError(code, message, status);
}

export type OpinionConfig = {
  enabled: boolean;
  doctorSharePct: number;
  replyHours: number;
};

export async function getOpinionConfig(
  db: PrismaClient,
): Promise<OpinionConfig> {
  const [en, share, hours] = await Promise.all([
    getSystemSetting(db, "opinion.enabled"),
    getSystemSetting(db, "opinion.doctor_share_pct"),
    getSystemSetting(db, "opinion.reply_hours"),
  ]);
  const int = (v: string | null, d: number, lo: number, hi: number) => {
    const n = Number(v);
    return v != null && Number.isInteger(n) && n >= lo && n <= hi ? n : d;
  };
  return {
    enabled: en.value !== "false",
    doctorSharePct: int(share.value, 80, 0, 100),
    replyHours: int(hours.value, 72, 12, 168),
  };
}

export function splitOpinionFee(feePaise: number, doctorSharePct: number) {
  const doctorSharePaise = Math.round(
    (feePaise * Math.min(100, Math.max(0, doctorSharePct))) / 100,
  );
  return { doctorSharePaise, platformFeePaise: feePaise - doctorSharePaise };
}

/** Price shown on a doctor's profile, or null when the doctor doesn't offer it. */
export async function doctorOpinionOffer(
  db: PrismaClient,
  doctorProfileId: string,
) {
  const config = await getOpinionConfig(db);
  if (!config.enabled) return null;
  const d = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: { secondOpinionFeePaise: true, verificationStatus: true },
  });
  if (
    !d ||
    d.verificationStatus !== "APPROVED" ||
    d.secondOpinionFeePaise == null
  )
    return null;
  return { feePaise: d.secondOpinionFeePaise, replyHours: config.replyHours };
}

/* ---------------- Doctor settings ---------------- */

async function doctorOf(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({
    where: { userId },
    select: { id: true, secondOpinionFeePaise: true, verificationStatus: true },
  });
  if (!d) fail("FORBIDDEN", "Only doctors can do this.", 403);
  return d;
}

export async function getOpinionSettings(db: PrismaClient, userId: string) {
  const d = await doctorOf(db, userId);
  const config = await getOpinionConfig(db);
  return {
    feePaise: d.secondOpinionFeePaise,
    enabled: config.enabled,
    doctorSharePct: config.doctorSharePct,
    replyHours: config.replyHours,
  };
}

/** feePaise null turns it off; ₹100 to ₹20,000. */
export async function setOpinionFee(
  db: PrismaClient,
  userId: string,
  input: { feePaise?: unknown },
) {
  const d = await doctorOf(db, userId);
  let fee: number | null = null;
  if (input.feePaise != null && input.feePaise !== "") {
    fee = Number(input.feePaise);
    if (!Number.isInteger(fee) || fee < 100_00 || fee > 20_000_00)
      fail("VALIDATION_ERROR", "Set a price from ₹100 to ₹20,000.", 400);
  }
  await db.doctorProfile.update({
    where: { id: d.id },
    data: { secondOpinionFeePaise: fee },
  });
  return getOpinionSettings(db, userId);
}

/* ---------------- Patient ---------------- */

export type AskOpinionInput = {
  doctorProfileId?: unknown;
  question?: unknown;
  recordIds?: unknown;
  familyMemberId?: unknown;
  idempotencyKey?: unknown;
};

async function releaseStaleUnpaid(
  db: PrismaClient,
  where: { patientUserId?: string },
  now: Date,
) {
  const stale = await db.secondOpinion.findMany({
    where: {
      ...where,
      status: "PENDING_PAYMENT",
      createdAt: { lt: new Date(now.getTime() - UNPAID_TTL_MS) },
    },
    select: { id: true },
    take: 200,
  });
  if (!stale.length) return 0;
  const ids = stale.map((s) => s.id);
  await db.secondOpinion.updateMany({
    where: { id: { in: ids }, status: "PENDING_PAYMENT" },
    data: { status: "CANCELLED" },
  });
  // FAILED (not CANCELLED) so a late capture is still processed and refunded.
  await db.payment.updateMany({
    where: {
      secondOpinionId: { in: ids },
      status: { in: ["CREATED", "PENDING"] },
    },
    data: { status: "FAILED" },
  });
  return ids.length;
}

export async function askSecondOpinion(
  db: PrismaClient,
  patientUserId: string,
  input: AskOpinionInput,
  now = new Date(),
  providerIn?: PaymentProvider,
) {
  const key =
    typeof input.idempotencyKey === "string" ? input.idempotencyKey.trim() : "";
  if (key.length < 8 || key.length > 80)
    fail("VALIDATION_ERROR", "Missing request key.", 400);
  const existing = await db.secondOpinion.findUnique({
    where: { idempotencyKey: key },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (existing) {
    if (existing.patientUserId !== patientUserId)
      fail("IDEMPOTENCY_CONFLICT", "Request key belongs to another user.", 409);
    // Released for non-payment: its payment can no longer be paid.
    if (
      existing.status === "CANCELLED" &&
      existing.payments[0]?.status !== "PAID"
    )
      fail(
        "OPINION_EXPIRED",
        "That request expired before it was paid. Please send it again.",
        409,
      );
    return {
      id: existing.id,
      paymentId: existing.payments[0]?.id ?? null,
      amountPaise: existing.feePaise,
    };
  }

  const doctorProfileId =
    typeof input.doctorProfileId === "string" ? input.doctorProfileId : "";
  const offer = doctorProfileId
    ? await doctorOpinionOffer(db, doctorProfileId)
    : null;
  if (!offer)
    fail(
      "OPINION_UNAVAILABLE",
      "This doctor doesn't give written second opinions.",
      409,
    );
  const doctor = await db.doctorProfile.findUnique({
    where: { id: doctorProfileId },
    select: { userId: true },
  });
  if (doctor?.userId === patientUserId)
    fail("VALIDATION_ERROR", "You can't ask yourself.", 400);

  const question =
    typeof input.question === "string" ? input.question.trim() : "";
  if (question.length < 20)
    fail(
      "VALIDATION_ERROR",
      "Describe your question in a few sentences (at least 20 characters).",
      400,
    );
  if (question.length > OPINION_QUESTION_MAX)
    fail(
      "VALIDATION_ERROR",
      `Keep the question under ${OPINION_QUESTION_MAX} characters.`,
      400,
    );

  let familyMemberId: string | null = null;
  if (typeof input.familyMemberId === "string" && input.familyMemberId) {
    const { assertFamilyMemberOwned } = await import("../patients/family");
    familyMemberId = (
      await assertFamilyMemberOwned(db, patientUserId, input.familyMemberId)
    ).id;
  }
  const wanted = Array.isArray(input.recordIds)
    ? [
        ...new Set(
          input.recordIds.filter((x): x is string => typeof x === "string"),
        ),
      ]
    : [];
  if (!wanted.length)
    fail(
      "VALIDATION_ERROR",
      "Choose at least one report for the doctor to read.",
      400,
    );
  if (wanted.length > OPINION_MAX_RECORDS)
    fail(
      "VALIDATION_ERROR",
      `Choose up to ${OPINION_MAX_RECORDS} reports.`,
      400,
    );
  const owned = await db.healthRecord.findMany({
    where: { id: { in: wanted }, ownerUserId: patientUserId },
    select: { id: true },
  });
  if (owned.length !== wanted.length)
    fail("VALIDATION_ERROR", "One of those reports isn't yours.", 400);

  // One question per doctor at a time, counting ones still waiting for payment
  // (after old unpaid ones are released), so two tabs can't create two to pay for.
  await releaseStaleUnpaid(db, { patientUserId }, now);
  const open = await db.secondOpinion.findFirst({
    where: {
      patientUserId,
      doctorProfileId,
      status: { in: ["OPEN", "PENDING_PAYMENT"] },
    },
    select: { status: true },
  });
  if (open)
    fail(
      "OPINION_OPEN",
      open.status === "OPEN"
        ? "You already have a question waiting with this doctor."
        : "You have an unpaid question with this doctor. Pay for it or withdraw it first.",
      409,
    );
  const config = await getOpinionConfig(db);
  const split = splitOpinionFee(offer.feePaise, config.doctorSharePct);
  const provider = providerIn ?? getPaymentProvider();
  const order = await provider.createOrder({
    amountPaise: offer.feePaise,
    currency: "INR",
    receipt: `op_${key}`.slice(0, 40),
    notes: { purpose: "SECOND_OPINION", doctorProfileId },
  });
  return db.$transaction(async (tx) => {
    const row = await tx.secondOpinion.create({
      data: {
        patientUserId,
        familyMemberId,
        doctorProfileId,
        question,
        recordIds: wanted,
        feePaise: offer.feePaise,
        doctorSharePaise: split.doctorSharePaise,
        platformFeePaise: split.platformFeePaise,
        idempotencyKey: key,
        createdAt: now,
      },
    });
    const payment = await tx.payment.create({
      data: {
        provider: order.provider,
        providerOrderId: order.orderId,
        amountPaise: offer.feePaise,
        platformFeePaise: split.platformFeePaise,
        currency: order.currency,
        status: "PENDING",
        purpose: "SECOND_OPINION",
        idempotencyKey: `op-${row.id}`,
        payerUserId: patientUserId,
        secondOpinionId: row.id,
        metadata: { receipt: order.orderId, listPaise: offer.feePaise },
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "second_opinion.created",
        entityType: "second_opinion",
        entityId: row.id,
        metadata: { doctorProfileId, feePaise: offer.feePaise },
      },
    });
    return { id: row.id, paymentId: payment.id, amountPaise: offer.feePaise };
  });
}

/** Webhook step for SECOND_OPINION payments. A capture after the question closed is refunded. */
export async function markSecondOpinionPaid(
  db: PrismaClient,
  payment: {
    id: string;
    secondOpinionId: string | null;
    amountPaise: number;
    payerUserId: string;
  },
  providerPaymentId: string,
  provider: PaymentProvider,
  now = new Date(),
) {
  await db.payment.update({
    where: { id: payment.id },
    data: { status: "PAID", providerPaymentId, paidAt: now },
  });
  const { issueInvoice } = await import("../payments/service");
  await issueInvoice(db, payment.id, {
    amountPaise: payment.amountPaise,
    currency: "INR",
    lineDescription: "Written second opinion",
  });
  if (!payment.secondOpinionId) return;
  const config = await getOpinionConfig(db);
  const dueAt = new Date(now.getTime() + config.replyHours * 3_600_000);
  const opened = await db.secondOpinion.updateMany({
    where: { id: payment.secondOpinionId, status: "PENDING_PAYMENT" },
    data: { status: "OPEN", paidAt: now, dueAt },
  });
  const row = await db.secondOpinion.findUnique({
    where: { id: payment.secondOpinionId },
    include: {
      doctor: {
        select: {
          userId: true,
          displayName: true,
          user: { select: { name: true } },
        },
      },
    },
  });
  if (!row) return;
  if (opened.count === 1) {
    const doctorName =
      row.doctor.displayName ?? row.doctor.user.name ?? "the doctor";
    await notifyUser(
      db,
      {
        userId: row.patientUserId,
        kind: "consult",
        title: "Question sent",
        body: `Dr ${doctorName.replace(/^Dr\.?\s*/i, "")} will reply by ${formatIstDate(dueAt)}, or you get a full refund.`,
        href: `/patient/opinions/${row.id}`,
      },
      { now },
    );
    await notifyUser(
      db,
      {
        userId: row.doctor.userId,
        kind: "consult",
        title: "New second opinion request",
        body: `${row.recordIds.length} report${row.recordIds.length === 1 ? "" : "s"} to read · reply by ${formatIstDate(dueAt)}.`,
        href: `/doctor/opinions/${row.id}`,
      },
      { now },
    );
    return;
  }
  // Paid after it was cancelled or expired: give the money back.
  if (row.status !== "OPEN" && row.status !== "ANSWERED") {
    const { refundHeldPayments } = await import("../appointments/changes");
    await refundHeldPayments(
      db,
      { secondOpinionId: row.id },
      100,
      payment.payerUserId,
      "Payment arrived after the question was closed.",
      { secondOpinionId: row.id },
      provider,
    );
  }
}

export type OpinionDto = {
  id: string;
  status: string;
  question: string;
  answer: string | null;
  suggestVisit: boolean;
  declineReason: string | null;
  feePaise: number;
  doctorSharePaise: number;
  createdAt: string;
  paidAt: string | null;
  dueAt: string | null;
  answeredAt: string | null;
  familyMemberId: string | null;
  patientName: string;
  doctor: { id: string; slug: string; name: string };
  records: Array<{
    id: string;
    title: string;
    kind: string;
    recordDate: string;
    contentType: string;
  }>;
  paymentId: string | null;
  refundedPaise: number;
};

const include = {
  doctor: {
    select: {
      id: true,
      slug: true,
      displayName: true,
      user: { select: { name: true } },
    },
  },
  patient: { select: { name: true } },
  payments: {
    orderBy: { createdAt: "desc" as const },
    take: 1,
    include: {
      refunds: {
        where: { status: { not: "FAILED" as const } },
        select: { amountPaise: true },
      },
    },
  },
};

async function toDto(
  db: PrismaClient,
  row: NonNullable<Awaited<ReturnType<typeof loadOpinion>>>,
): Promise<OpinionDto> {
  const [records, member] = await Promise.all([
    db.healthRecord.findMany({
      where: { id: { in: row.recordIds }, ownerUserId: row.patientUserId },
      select: {
        id: true,
        title: true,
        kind: true,
        recordDate: true,
        contentType: true,
      },
      orderBy: { recordDate: "desc" },
    }),
    row.familyMemberId
      ? db.patientFamilyMember.findUnique({
          where: { id: row.familyMemberId },
          select: { fullName: true },
        })
      : null,
  ]);
  const p = row.payments[0];
  return {
    id: row.id,
    status: row.status,
    question: row.question,
    answer: row.answer,
    suggestVisit: row.suggestVisit,
    declineReason: row.declineReason,
    feePaise: row.feePaise,
    doctorSharePaise: row.doctorSharePaise,
    createdAt: row.createdAt.toISOString(),
    paidAt: row.paidAt?.toISOString() ?? null,
    dueAt: row.dueAt?.toISOString() ?? null,
    answeredAt: row.answeredAt?.toISOString() ?? null,
    familyMemberId: row.familyMemberId,
    patientName: member?.fullName ?? row.patient.name ?? "Patient",
    doctor: {
      id: row.doctor.id,
      slug: row.doctor.slug,
      name: row.doctor.displayName ?? row.doctor.user.name ?? "Doctor",
    },
    records: records.map((r) => ({
      ...r,
      recordDate: r.recordDate.toISOString().slice(0, 10),
    })),
    paymentId: p?.id ?? null,
    refundedPaise: p ? p.refunds.reduce((s, r) => s + r.amountPaise, 0) : 0,
  };
}

function loadOpinion(db: PrismaClient, id: string) {
  return db.secondOpinion.findUnique({ where: { id }, include });
}

export async function listMyOpinions(
  db: PrismaClient,
  userId: string,
  now = new Date(),
  opts: { take?: number } = {},
) {
  await releaseStaleUnpaid(db, { patientUserId: userId }, now);
  const rows = await db.secondOpinion.findMany({
    where: {
      patientUserId: userId,
      NOT: { status: "CANCELLED", paidAt: null },
    },
    include,
    orderBy: { createdAt: "desc" },
    take: opts.take ?? 50,
  });
  return Promise.all(rows.map((r) => toDto(db, r)));
}

export async function getMyOpinion(
  db: PrismaClient,
  userId: string,
  id: string,
) {
  const row = await loadOpinion(db, id);
  if (!row || row.patientUserId !== userId)
    fail("NOT_FOUND", "Question not found.", 404);
  return toDto(db, row);
}

async function refundAndClose(
  db: PrismaClient,
  row: { id: string; patientUserId: string },
  status: "DECLINED" | "EXPIRED" | "CANCELLED",
  actorId: string | null,
  reason: string,
  extra: { declineReason?: string } = {},
  provider?: PaymentProvider,
) {
  const closed = await db.secondOpinion.updateMany({
    where: { id: row.id, status: "OPEN" },
    data: { status, ...extra },
  });
  if (closed.count !== 1) return false;
  const { refundHeldPayments } = await import("../appointments/changes");
  await refundHeldPayments(
    db,
    { secondOpinionId: row.id },
    100,
    actorId,
    reason,
    { secondOpinionId: row.id },
    provider,
  );
  await db.auditLog.create({
    data: {
      actorId,
      action: `second_opinion.${status.toLowerCase()}`,
      entityType: "second_opinion",
      entityId: row.id,
      metadata: { reason },
    },
  });
  return true;
}

/** Patient withdraws a question that hasn't been answered: full refund. */
export async function cancelMyOpinion(
  db: PrismaClient,
  userId: string,
  id: string,
  provider?: PaymentProvider,
) {
  const row = await loadOpinion(db, id);
  if (!row || row.patientUserId !== userId)
    fail("NOT_FOUND", "Question not found.", 404);
  if (row.status === "PENDING_PAYMENT") {
    await db.secondOpinion.updateMany({
      where: { id, status: "PENDING_PAYMENT" },
      data: { status: "CANCELLED" },
    });
    await db.payment.updateMany({
      where: { secondOpinionId: id, status: { in: ["CREATED", "PENDING"] } },
      data: { status: "FAILED" },
    });
  } else if (row.status === "OPEN") {
    await refundAndClose(
      db,
      row,
      "CANCELLED",
      userId,
      "Patient withdrew the question.",
      {},
      provider,
    );
  } else {
    fail("OPINION_CLOSED", "This question can't be withdrawn now.", 409);
  }
  return getMyOpinion(db, userId, id);
}

/* ---------------- Doctor ---------------- */

export async function listDoctorOpinions(db: PrismaClient, userId: string, take = 100) {
  const d = await doctorOf(db, userId);
  const rows = await db.secondOpinion.findMany({
    where: {
      doctorProfileId: d.id,
      status: { in: ["OPEN", "ANSWERED", "DECLINED", "EXPIRED"] },
    },
    include,
    orderBy: [{ status: "desc" }, { dueAt: "asc" }],
    take,
  });
  const list = await Promise.all(rows.map((r) => toDto(db, r)));
  // Open first (soonest due), then the rest newest first.
  return [
    ...list.filter((o) => o.status === "OPEN"),
    ...list
      .filter((o) => o.status !== "OPEN")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  ];
}

export async function getDoctorOpinion(
  db: PrismaClient,
  userId: string,
  id: string,
) {
  const d = await doctorOf(db, userId);
  const row = await loadOpinion(db, id);
  if (
    !row ||
    row.doctorProfileId !== d.id ||
    row.status === "PENDING_PAYMENT" ||
    row.status === "CANCELLED"
  )
    fail("NOT_FOUND", "Request not found.", 404);
  return toDto(db, row);
}

export async function answerOpinion(
  db: PrismaClient,
  userId: string,
  id: string,
  input: { answer?: unknown; suggestVisit?: unknown },
  now = new Date(),
) {
  const d = await doctorOf(db, userId);
  const answer = typeof input.answer === "string" ? input.answer.trim() : "";
  if (answer.length < 40)
    fail(
      "VALIDATION_ERROR",
      "Write a fuller answer (at least 40 characters).",
      400,
    );
  if (answer.length > OPINION_ANSWER_MAX)
    fail(
      "VALIDATION_ERROR",
      `Keep the answer under ${OPINION_ANSWER_MAX} characters.`,
      400,
    );
  const done = await db.secondOpinion.updateMany({
    where: { id, doctorProfileId: d.id, status: "OPEN" },
    data: {
      status: "ANSWERED",
      answer,
      suggestVisit: input.suggestVisit === true,
      answeredAt: now,
    },
  });
  if (done.count !== 1)
    fail("OPINION_CLOSED", "This request is no longer open.", 409);
  const row = (await loadOpinion(db, id))!;
  await notifyUser(
    db,
    {
      userId: row.patientUserId,
      kind: "consult",
      title: "Your second opinion is ready",
      body: `Dr ${(row.doctor.displayName ?? row.doctor.user.name ?? "").replace(/^Dr\.?\s*/i, "")} has replied to your question.`,
      href: `/patient/opinions/${row.id}`,
    },
    { now },
  );
  return toDto(db, row);
}

export async function declineOpinion(
  db: PrismaClient,
  userId: string,
  id: string,
  input: { reason?: unknown },
  now = new Date(),
  provider?: PaymentProvider,
) {
  const d = await doctorOf(db, userId);
  const reason =
    typeof input.reason === "string" ? input.reason.trim().slice(0, 300) : "";
  if (reason.length < 5)
    fail("VALIDATION_ERROR", "Tell the patient why, in a line.", 400);
  const row = await loadOpinion(db, id);
  if (!row || row.doctorProfileId !== d.id)
    fail("NOT_FOUND", "Request not found.", 404);
  if (
    !(await refundAndClose(
      db,
      row,
      "DECLINED",
      userId,
      "Doctor declined the question.",
      { declineReason: reason },
      provider,
    ))
  ) {
    fail("OPINION_CLOSED", "This request is no longer open.", 409);
  }
  await notifyUser(
    db,
    {
      userId: row.patientUserId,
      kind: "consult",
      title: "Second opinion declined, refund on its way",
      body: reason,
      href: `/patient/opinions/${row.id}`,
    },
    { now },
  );
  return getDoctorOpinion(db, userId, id);
}

/** Doctor may open a report the patient shared with them for an open or answered question. */
export async function opinionSharesRecord(
  db: PrismaClient,
  doctorUserId: string,
  ownerUserId: string,
  recordId: string,
) {
  const hit = await db.secondOpinion.findFirst({
    where: {
      patientUserId: ownerUserId,
      doctor: { userId: doctorUserId },
      status: { in: ["OPEN", "ANSWERED"] },
      recordIds: { has: recordId },
    },
    select: { id: true },
  });
  return hit != null;
}

/** Sweep: unpaid requests are released; overdue ones expire with a full refund. */
export async function sweepSecondOpinions(db: PrismaClient, now = new Date()) {
  const released = await releaseStaleUnpaid(db, {}, now);
  const overdue = await db.secondOpinion.findMany({
    where: { status: "OPEN", dueAt: { lt: now } },
    select: { id: true, patientUserId: true },
    take: 100,
  });
  let expired = 0;
  for (const row of overdue) {
    if (!(await refundAndClose(db, row, "EXPIRED", null, "No answer in time.")))
      continue;
    expired++;
    await notifyUser(
      db,
      {
        userId: row.patientUserId,
        kind: "consult",
        title: "No reply in time, full refund",
        body: "The doctor couldn't answer your question in time, so your payment is being refunded. You can ask another doctor.",
        href: `/patient/opinions/${row.id}`,
      },
      { now },
    );
  }
  return released + expired;
}

/** Doctors who give written opinions, for the "ask" picker. */
export async function listOpinionDoctors(
  db: PrismaClient,
  opts: { q?: string | null } = {},
) {
  const config = await getOpinionConfig(db);
  if (!config.enabled) return [];
  const q = opts.q?.trim();
  const rows = await db.doctorProfile.findMany({
    where: {
      verificationStatus: "APPROVED",
      secondOpinionFeePaise: { not: null },
      ...(q
        ? {
            OR: [
              { displayName: { contains: q, mode: "insensitive" } },
              { user: { name: { contains: q, mode: "insensitive" } } },
              {
                specialities: {
                  some: {
                    speciality: { name: { contains: q, mode: "insensitive" } },
                  },
                },
              },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      slug: true,
      displayName: true,
      secondOpinionFeePaise: true,
      user: { select: { name: true } },
      specialities: {
        select: { speciality: { select: { name: true } } },
        take: 2,
      },
    },
    orderBy: { secondOpinionFeePaise: "asc" },
    take: 50,
  });
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.displayName ?? r.user.name ?? "Doctor",
    specialities: r.specialities.map((s) => s.speciality.name),
    feePaise: r.secondOpinionFeePaise!,
    replyHours: config.replyHours,
  }));
}
