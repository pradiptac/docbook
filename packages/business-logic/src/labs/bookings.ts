import type { Prisma, PrismaClient } from "@docbook/database";
import { createLabBookingSchema, labCancelSchema, labPincodeQuerySchema, labSlotsQuerySchema, labStatusSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getPaymentProvider, type PaymentProvider } from "../payments/provider";
import { notifyUser, addInboxItem } from "../engagement/inbox";
import { appLink } from "../engagement/whatsapp";
import { utcToIstParts } from "../appointments/time";
import { DEFAULT_VISIT_POLICY, patientChangeOptions, type VisitPolicy } from "../appointments/changes";
import { lockKey } from "../offers/lock";
import {
  LAB_PENDING_PAYMENT_TTL_MS,
  getLabsConfig,
  labCanCancel,
  labReportUploadAllowed,
  labSlotsForDay,
  labTransitionAllowed,
  pincodeServed,
  type LabSlot,
  type LabStatus,
} from "./config";
import { LIVE_TEST_WHERE, parseOrFail, requireLabStaff } from "./catalogue";
import { formatIstWeekdayDateTime } from "../utils/date-format";

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const DAY_MS = 86_400_000;
const rs = (p: number) => `₹${(p / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

function istDate(d: Date): string {
  const p = utcToIstParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

function whenIst(d: Date): string {
  return formatIstWeekdayDateTime(d);
}

/* ---------------- Cart ---------------- */

const labForCart = {
  id: true,
  name: true,
  slug: true,
  isLab: true,
  isSandbox: true,
  isDemo: true,
  labCollectionPincodes: true,
  labCollectionFeePaise: true,
  labNoticeHours: true,
  contactPhone: true,
  visitPolicyOn: true,
  patientCanCancel: true,
  patientCanReschedule: true,
  changeCutoffHours: true,
  maxReschedules: true,
  fullRefundHours: true,
  lateRefundPercent: true,
  paymentMode: true,
  branches: {
    where: { isActive: true },
    orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }],
    take: 1,
    select: { id: true, name: true, addressLine1: true, addressLine2: true, city: true, state: true, pinCode: true, contactPhone: true },
  },
} satisfies Prisma.ClinicSelect;

export type LabCart = {
  lab: Prisma.ClinicGetPayload<{ select: typeof labForCart }>;
  tests: { id: string; name: string; kind: "TEST" | "PACKAGE"; pricePaise: number; homeCollection: boolean }[];
  itemPaise: number[];
  collectionFeePaise: number;
};

/**
 * Check a cart: every test is live, all from one lab (one lab per order),
 * and every test can be collected at home when home collection is chosen.
 */
export async function resolveLabCart(db: PrismaClient, testIds: string[], mode: "HOME" | "LAB_VISIT"): Promise<LabCart> {
  const ids = [...new Set(testIds)];
  if (!ids.length) fail("CART_EMPTY", "Add at least one test.");
  const tests = await db.labTest.findMany({
    where: { id: { in: ids }, ...LIVE_TEST_WHERE },
    select: { id: true, name: true, kind: true, pricePaise: true, homeCollection: true, clinicId: true },
  });
  if (tests.length !== ids.length) fail("TEST_UNAVAILABLE", "One of the tests in your cart isn't available any more. Please remove it.", 409);
  const clinicIds = new Set(tests.map((t) => t.clinicId));
  if (clinicIds.size > 1) fail("MIXED_LABS", "Tests in one order must be from the same lab. Please book the others separately.", 400);
  const lab = await db.clinic.findUnique({ where: { id: tests[0]!.clinicId }, select: labForCart });
  if (!lab || !lab.isLab) fail("TEST_UNAVAILABLE", "This lab isn't taking orders right now.", 409);
  if (mode === "HOME") {
    const lab_only = tests.find((t) => !t.homeCollection);
    if (lab_only) fail("HOME_NOT_AVAILABLE", `${lab_only.name} needs a visit to the lab. Choose a lab visit instead.`, 400);
  }
  const ordered = ids.map((id) => tests.find((t) => t.id === id)!);
  return {
    lab,
    tests: ordered.map((t) => ({ id: t.id, name: t.name, kind: t.kind, pricePaise: t.pricePaise, homeCollection: t.homeCollection })),
    itemPaise: ordered.map((t) => t.pricePaise),
    collectionFeePaise: mode === "HOME" ? lab.labCollectionFeePaise : 0,
  };
}

/* ---------------- Slots and pincode ---------------- */

/** Statuses that hold a place in a collection window. */
function liveInWindow(now: Date): Prisma.LabBookingWhereInput {
  return {
    OR: [
      { status: { in: ["BOOKED", "SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY", "COMPLETED"] } },
      { status: "PENDING_PAYMENT", createdAt: { gt: new Date(now.getTime() - LAB_PENDING_PAYMENT_TTL_MS) } },
    ],
  };
}

async function windowCounts(db: PrismaClient | Prisma.TransactionClient, clinicId: string, date: string, now: Date) {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const start = new Date(Date.UTC(y, m - 1, d) - 5.5 * 3_600_000);
  const rows = await db.labBooking.findMany({
    where: { clinicId, slotStart: { gte: start, lt: new Date(start.getTime() + DAY_MS) }, AND: [liveInWindow(now)] },
    select: { windowId: true },
  });
  const map = new Map<string, number>();
  for (const r of rows) if (r.windowId) map.set(r.windowId, (map.get(r.windowId) ?? 0) + 1);
  return map;
}

async function slotsFor(db: PrismaClient, lab: { id: string; labNoticeHours: number }, mode: "HOME" | "LAB_VISIT", date: string, now: Date): Promise<LabSlot[]> {
  const config = await getLabsConfig(db);
  const last = istDate(new Date(now.getTime() + config.bookingDays * DAY_MS));
  const today = istDate(now);
  if (date < today || date > last) return [];
  const windows = await db.labCollectionWindow.findMany({ where: { clinicId: lab.id, mode, isActive: true } });
  if (!windows.length) return [];
  const booked = await windowCounts(db, lab.id, date, now);
  return labSlotsForDay({ windows, mode, date, booked, noticeHours: lab.labNoticeHours, now });
}

export async function listLabSlots(db: PrismaClient, raw: unknown, now = new Date()) {
  const q = parseOrFail(labSlotsQuerySchema, raw);
  const lab = await db.clinic.findFirst({ where: { slug: q.clinicSlug, isLab: true }, select: { id: true, labNoticeHours: true } });
  if (!lab) fail("LAB_NOT_FOUND", "Lab not found.", 404);
  const config = await getLabsConfig(db);
  const days: string[] = [];
  for (let i = 0; i <= config.bookingDays; i++) days.push(istDate(new Date(now.getTime() + i * DAY_MS)));
  return { date: q.date, days, slots: await slotsFor(db, lab, q.mode, q.date, now) };
}

export async function checkLabPincode(db: PrismaClient, raw: unknown) {
  const q = parseOrFail(labPincodeQuerySchema, raw);
  const lab = await db.clinic.findFirst({ where: { slug: q.clinicSlug, isLab: true }, select: { labCollectionPincodes: true, labCollectionFeePaise: true } });
  if (!lab) fail("LAB_NOT_FOUND", "Lab not found.", 404);
  return { pincode: q.pincode, served: pincodeServed(lab, q.pincode), collectionFeePaise: lab.labCollectionFeePaise };
}

/* ---------------- DTO ---------------- */

const bookingInclude = {
  items: { orderBy: { id: "asc" as const } },
  history: { orderBy: { createdAt: "asc" as const } },
  payments: { orderBy: { createdAt: "desc" as const }, select: { id: true, status: true, amountPaise: true, refunds: { select: { amountPaise: true, status: true } } } },
  clinic: { select: labForCart },
  patient: { select: { id: true, name: true, phone: true } },
} satisfies Prisma.LabBookingInclude;

type BookingRow = Prisma.LabBookingGetPayload<{ include: typeof bookingInclude }>;

function labPolicy(lab: LabCart["lab"]): VisitPolicy {
  if (!lab.visitPolicyOn) return DEFAULT_VISIT_POLICY;
  return {
    patientCanCancel: lab.patientCanCancel,
    patientCanReschedule: lab.patientCanReschedule,
    changeCutoffHours: lab.changeCutoffHours,
    maxReschedules: lab.maxReschedules,
    fullRefundHours: lab.fullRefundHours,
    lateRefundPercent: lab.lateRefundPercent,
    paymentMode: lab.paymentMode,
  };
}

function paidOf(row: BookingRow): number {
  return row.payments
    .filter((p) => ["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING"].includes(p.status))
    .reduce((s, p) => s + p.amountPaise - p.refunds.filter((r) => r.status !== "FAILED").reduce((a, r) => a + r.amountPaise, 0), 0);
}

/** What a patient cancel would do now. */
export function labCancelOptions(row: Pick<BookingRow, "status" | "slotStart">, lab: LabCart["lab"], paidPaise: number, now = new Date()) {
  if (row.status === "PENDING_PAYMENT") return { canCancel: true, refundPercent: 0, refundPaise: 0, block: null as string | null };
  if (row.status !== "BOOKED") return { canCancel: false, refundPercent: 0, refundPaise: 0, block: "state" };
  const o = patientChangeOptions(labPolicy(lab), { status: "CONFIRMED", startsAt: row.slotStart, rescheduleCount: 0, providerChangedAt: null }, paidPaise, now);
  return { canCancel: o.canCancel, refundPercent: o.refundPercent, refundPaise: o.refundPaise, block: o.cancelBlock };
}

export function toLabBookingDto(row: BookingRow, now = new Date()) {
  const branch = row.clinic.branches[0] ?? null;
  const paid = paidOf(row);
  const cancel = labCancelOptions(row, row.clinic, paid, now);
  return {
    id: row.id,
    status: row.status as LabStatus,
    mode: row.mode,
    slotStart: row.slotStart.toISOString(),
    slotEnd: row.slotEnd.toISOString(),
    lab: {
      name: row.clinic.name,
      slug: row.clinic.slug,
      phone: branch?.contactPhone ?? row.clinic.contactPhone ?? null,
      address: branch ? [branch.addressLine1, branch.addressLine2, branch.city, branch.pinCode].filter(Boolean).join(", ") : null,
    },
    patient: { id: row.patient.id, name: row.patient.name, phone: row.contactPhone ?? row.patient.phone },
    items: row.items.map((i) => ({ id: i.id, labTestId: i.labTestId, name: i.name, kind: i.kind, pricePaise: i.pricePaise })),
    itemsPaise: row.itemsPaise,
    collectionFeePaise: row.collectionFeePaise,
    discountPaise: row.discountPaise,
    creditPaise: row.creditPaise,
    totalPaise: row.totalPaise,
    couponCode: row.couponCode,
    addressLine: row.addressLine,
    pincode: row.pincode,
    notes: row.notes,
    reportRecordId: row.reportRecordId,
    cancelReason: row.cancelReason,
    cancelledBy: row.cancelledBy,
    payment: row.payments[0] ? { id: row.payments[0].id, status: row.payments[0].status } : null,
    paidPaise: paid,
    refundedPaise: row.payments.reduce((s, p) => s + p.refunds.filter((r) => r.status !== "FAILED").reduce((a, r) => a + r.amountPaise, 0), 0),
    canCancel: cancel.canCancel,
    cancelRefundPercent: cancel.refundPercent,
    cancelRefundPaise: cancel.refundPaise,
    history: row.history.map((h) => ({ status: h.toStatus as LabStatus, at: h.createdAt.toISOString(), note: h.note })),
    createdAt: row.createdAt.toISOString(),
  };
}

export type LabBookingDto = ReturnType<typeof toLabBookingDto>;

async function loadBooking(db: PrismaClient, id: string) {
  return db.labBooking.findUnique({ where: { id }, include: bookingInclude });
}

/* ---------------- Create (pay first) ---------------- */

export async function createLabBooking(
  db: PrismaClient,
  patientUserId: string,
  raw: unknown,
  providerIn?: PaymentProvider,
  now = new Date(),
) {
  const input = parseOrFail(createLabBookingSchema, raw);
  const config = await getLabsConfig(db);
  if (!config.labsEnabled) fail("LABS_OFF", "Lab tests can't be booked right now.", 409);

  const existing = await db.labBooking.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: bookingInclude });
  if (existing) {
    if (existing.patientUserId !== patientUserId) fail("IDEMPOTENCY_CONFLICT", "Idempotency key belongs to another user.", 409);
    return { booking: toLabBookingDto(existing, now), checkout: await checkoutFor(db, existing.id) };
  }

  const cart = await resolveLabCart(db, input.testIds, input.mode);
  const lab = cart.lab;

  // One-tap booking from a doctor's suggestion: same patient, tests from it.
  let suggestionId: string | null = null;
  let familyMemberId: string | null = null;
  if (input.suggestionToken) {
    const s = await db.labSuggestion.findUnique({ where: { token: input.suggestionToken } });
    if (!s || s.patientUserId !== patientUserId) fail("SUGGESTION_NOT_FOUND", "This suggestion isn't for your account.", 404);
    suggestionId = s.id;
    familyMemberId = s.familyMemberId;
  }
  if (input.familyMemberId) {
    const { assertFamilyMemberOwned } = await import("../patients/family");
    familyMemberId = (await assertFamilyMemberOwned(db, patientUserId, input.familyMemberId)).id;
  }

  if (input.mode === "HOME" && !pincodeServed(lab, input.pincode)) {
    fail("PINCODE_NOT_SERVED", "This lab doesn't collect samples at that pincode yet. Choose a lab visit or another lab.", 400);
  }

  const slotStart = new Date(input.slotStart);
  const date = istDate(slotStart);
  const slots = await slotsFor(db, lab, input.mode, date, now);
  const slot = slots.find((s) => s.start === slotStart.toISOString());
  if (!slot) fail("SLOT_UNAVAILABLE", "That time isn't available any more. Please pick another.", 409);

  const { resolveOffers, commitOffers } = await import("../offers/checkout");
  const offers = await resolveOffers(
    db,
    patientUserId,
    {
      listPaise: cart.itemPaise.reduce((s, p) => s + p, 0),
      extraPaise: cart.collectionFeePaise,
      target: { kind: "lab_order", doctorProfileId: null, specialityIds: [] },
      couponCode: input.couponCode,
      useCredit: input.useCredit,
    },
    now,
  );
  const price = offers.price;
  const provider = providerIn ?? getPaymentProvider();
  const order = await provider.createOrder({
    amountPaise: price.payablePaise,
    currency: "INR",
    receipt: `lab_${input.idempotencyKey}`.slice(0, 40),
    notes: { purpose: "LAB_TEST", clinicId: lab.id },
  });

  const bookingId = await db.$transaction(async (tx) => {
    // Capacity is counted and taken under a lock per window and day.
    await lockKey(tx, `labwin:${slot.windowId}:${date}`);
    const taken = await tx.labBooking.count({ where: { windowId: slot.windowId, slotStart, AND: [liveInWindow(now)] } });
    const window = await tx.labCollectionWindow.findUnique({ where: { id: slot.windowId }, select: { capacity: true } });
    if (!window || taken >= window.capacity) fail("SLOT_FULL", "That time just filled up. Please pick another.", 409);
    const booking = await tx.labBooking.create({
      data: {
        patientUserId,
        familyMemberId,
        clinicId: lab.id,
        clinicBranchId: lab.branches[0]?.id ?? null,
        status: "PENDING_PAYMENT",
        mode: input.mode,
        windowId: slot.windowId,
        createdAt: now,
        slotStart,
        slotEnd: new Date(slot.end),
        addressLine: input.mode === "HOME" ? input.addressLine : null,
        pincode: input.mode === "HOME" ? input.pincode ?? null : null,
        contactPhone: input.contactPhone,
        itemsPaise: price.listPaise,
        collectionFeePaise: price.extraPaise,
        discountPaise: price.discountPaise,
        creditPaise: price.creditPaise,
        totalPaise: price.payablePaise,
        couponCode: offers.coupon?.code ?? null,
        suggestionId,
        notes: input.notes,
        idempotencyKey: input.idempotencyKey,
      },
    });
    for (const t of cart.tests) {
      await tx.labBookingItem.create({ data: { bookingId: booking.id, labTestId: t.id, kind: t.kind, name: t.name, pricePaise: t.pricePaise } });
    }
    await tx.labBookingStatusHistory.create({ data: { bookingId: booking.id, fromStatus: null, toStatus: "PENDING_PAYMENT", actorId: patientUserId } });
    const payment = await tx.payment.create({
      data: {
        provider: order.provider,
        providerOrderId: order.orderId,
        amountPaise: price.payablePaise,
        discountPaise: price.discountPaise,
        creditPaise: price.creditPaise,
        couponCode: offers.coupon?.code ?? null,
        currency: order.currency,
        status: "PENDING",
        purpose: "LAB_TEST",
        idempotencyKey: `lab-${booking.id}`,
        payerUserId: patientUserId,
        labBookingId: booking.id,
        metadata: {
          receipt: order.orderId,
          listPaise: price.listPaise,
          collectionFeePaise: price.extraPaise,
          discountPaise: price.discountPaise,
          creditPaise: price.creditPaise,
          taxPaise: price.taxPaise,
        },
      },
    });
    await commitOffers(tx, { userId: patientUserId, paymentId: payment.id, offers }, now);
    await tx.auditLog.create({
      data: {
        actorId: patientUserId,
        action: "lab_booking.created",
        entityType: "lab_booking",
        entityId: booking.id,
        metadata: { clinicId: lab.id, mode: input.mode, totalPaise: price.payablePaise, coupon: offers.coupon?.code ?? null },
      },
    });
    return booking.id;
  });

  const row = (await loadBooking(db, bookingId))!;
  return {
    booking: toLabBookingDto(row, now),
    checkout: {
      payment: { id: row.payments[0]!.id, status: row.payments[0]!.status, amountPaise: row.payments[0]!.amountPaise },
      order: { orderId: order.orderId, publicKey: order.publicKey, amountPaise: order.amountPaise, currency: order.currency, provider: order.provider },
    },
  };
}

async function checkoutFor(db: PrismaClient, bookingId: string) {
  const p = await db.payment.findFirst({ where: { labBookingId: bookingId }, orderBy: { createdAt: "desc" } });
  if (!p) return null;
  return {
    payment: { id: p.id, status: p.status, amountPaise: p.amountPaise },
    order: { orderId: p.providerOrderId, publicKey: null, amountPaise: p.amountPaise, currency: p.currency, provider: p.provider },
  };
}

/** Price preview inputs for the shared offers quote. */
export async function labQuoteTarget(db: PrismaClient, testIds: string[], mode: "HOME" | "LAB_VISIT") {
  const cart = await resolveLabCart(db, testIds, mode);
  return {
    listPaise: cart.itemPaise.reduce((s, p) => s + p, 0),
    extraPaise: cart.collectionFeePaise,
    target: { kind: "lab_order" as const, doctorProfileId: null, specialityIds: [] as string[] },
  };
}

/* ---------------- Payment captured ---------------- */

async function notifyLabStaff(db: PrismaClient, clinicId: string, title: string, body: string, now: Date) {
  const members = await db.clinicMembership.findMany({ where: { clinicId }, select: { userId: true } });
  await Promise.all(members.map((m) => notifyUser(db, { userId: m.userId, kind: "lab", title, body, href: "/clinic/lab-tests" }, { now })));
}

/**
 * Webhook step for LAB_TEST payments: the order is booked and the lab told.
 * A capture after the order was released or cancelled is refunded in full.
 */
export async function markLabBookingPaid(
  db: PrismaClient,
  payment: { id: string; labBookingId: string | null; amountPaise: number; payerUserId: string; discountPaise?: number; creditPaise?: number; couponCode?: string | null },
  providerPaymentId: string,
  provider: PaymentProvider,
  now = new Date(),
) {
  await db.payment.update({ where: { id: payment.id }, data: { status: "PAID", providerPaymentId, paidAt: now } });
  const { issueInvoice } = await import("../payments/service");
  const { offerLineDescription, onOfferPaymentCaptured } = await import("../offers/checkout");
  await onOfferPaymentCaptured(db, payment.id, now);
  await issueInvoice(db, payment.id, {
    amountPaise: payment.amountPaise,
    currency: "INR",
    lineDescription: offerLineDescription("Lab tests", {
      discountPaise: payment.discountPaise ?? 0,
      creditPaise: payment.creditPaise ?? 0,
      couponCode: payment.couponCode ?? null,
    }),
  });
  if (!payment.labBookingId) return;
  const booked = await db.labBooking.updateMany({ where: { id: payment.labBookingId, status: "PENDING_PAYMENT" }, data: { status: "BOOKED" } });
  const row = await loadBooking(db, payment.labBookingId);
  if (!row) return;
  if (booked.count === 1) {
    await db.labBookingStatusHistory.create({ data: { bookingId: row.id, fromStatus: "PENDING_PAYMENT", toStatus: "BOOKED", actorId: payment.payerUserId } });
    if (row.suggestionId) {
      await db.labSuggestion.updateMany({ where: { id: row.suggestionId, bookingId: null }, data: { bookingId: row.id, bookedAt: now } });
    }
    const tests = row.items.map((i) => i.name).join(", ");
    const how = row.mode === "HOME" ? "Home collection" : "Lab visit";
    await notifyUser(
      db,
      {
        userId: row.patientUserId,
        kind: "lab",
        title: "Lab tests booked",
        body: `${tests} · ${how}, ${whenIst(row.slotStart)} · ${row.clinic.name}.`,
        href: `/patient/lab-tests/${row.id}`,
      },
      { now },
    );
    await notifyLabStaff(db, row.clinicId, "New lab order", `${tests} · ${how}, ${whenIst(row.slotStart)} · ${rs(row.totalPaise)} paid.`, now);
    return;
  }
  if (row.status === "CANCELLED") {
    const { refundHeldPayments } = await import("../appointments/changes");
    await refundHeldPayments(db, { labBookingId: row.id }, 100, payment.payerUserId, "Payment arrived after the order was closed.", { labBookingId: row.id }, provider);
  }
}

/* ---------------- Patient ---------------- */

export async function listMyLabBookings(db: PrismaClient, userId: string, now = new Date(), opts: { take?: number } = {}) {
  const rows = await db.labBooking.findMany({
    where: { patientUserId: userId, NOT: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now.getTime() - LAB_PENDING_PAYMENT_TTL_MS) } } },
    include: bookingInclude,
    orderBy: { slotStart: "desc" },
    take: opts.take ?? 100,
  });
  return rows.map((r) => toLabBookingDto(r, now));
}

export async function getMyLabBooking(db: PrismaClient, userId: string, id: string, now = new Date()) {
  const row = await loadBooking(db, id);
  if (!row || row.patientUserId !== userId) fail("NOT_FOUND", "Order not found.", 404);
  return toLabBookingDto(row, now);
}

async function releaseOffers(db: PrismaClient, bookingId: string, reason: string) {
  const open = await db.payment.findMany({ where: { labBookingId: bookingId, status: { in: ["CREATED", "PENDING"] } }, select: { id: true } });
  if (!open.length) return;
  // FAILED (not CANCELLED) so a late capture is still processed and refunded.
  await db.payment.updateMany({ where: { id: { in: open.map((p) => p.id) }, status: { in: ["CREATED", "PENDING"] } }, data: { status: "FAILED" } });
  const { releaseCouponForPayment } = await import("../offers/coupons");
  const { restoreCreditSpend } = await import("../offers/credits");
  for (const p of open) {
    await releaseCouponForPayment(db, p.id, reason);
    await restoreCreditSpend(db, p.id, reason);
  }
}

/** Patient cancel: free before payment; after, by the lab's visit-change policy. */
export async function cancelMyLabBooking(db: PrismaClient, userId: string, id: string, provider?: PaymentProvider, now = new Date()) {
  const row = await loadBooking(db, id);
  if (!row || row.patientUserId !== userId) fail("NOT_FOUND", "Order not found.", 404);
  const opts = labCancelOptions(row, row.clinic, paidOf(row), now);
  if (!opts.canCancel) {
    if (opts.block === "state") fail("INVALID_STATE", "The sample is already collected, so this order can't be cancelled online.", 409);
    if (opts.block === "policy") fail("CANCEL_NOT_ALLOWED", "This lab doesn't allow online cancellation. Please call the lab.", 409);
    fail("CANCEL_CUTOFF", "It's too close to your slot to cancel online. Please call the lab.", 409);
  }
  const claimed = await db.labBooking.updateMany({
    where: { id, status: row.status },
    data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "patient", cancelReason: "Cancelled by the patient." },
  });
  if (claimed.count !== 1) fail("INVALID_STATE", "This order just changed. Please refresh.", 409);
  await db.labBookingStatusHistory.create({ data: { bookingId: id, fromStatus: row.status, toStatus: "CANCELLED", actorId: userId, note: "Cancelled by the patient." } });
  if (row.status === "PENDING_PAYMENT") {
    await releaseOffers(db, id, "Order cancelled before payment.");
  } else {
    const { refundHeldPayments } = await import("../appointments/changes");
    await refundHeldPayments(db, { labBookingId: id }, opts.refundPercent, userId, "Patient cancelled the lab order.", { labBookingId: id }, provider);
    await notifyLabStaff(db, row.clinicId, "Lab order cancelled", `${row.items.map((i) => i.name).join(", ")} · ${whenIst(row.slotStart)} was cancelled by the patient.`, now);
  }
  await db.auditLog.create({
    data: { actorId: userId, action: "lab_booking.cancelled", entityType: "lab_booking", entityId: id, metadata: { by: "patient", refundPercent: opts.refundPercent } },
  });
  return getMyLabBooking(db, userId, id, now);
}

/* ---------------- Lab staff ---------------- */

async function loadForLab(db: PrismaClient, userId: string, id: string) {
  // Moving, cancelling (with refund) and reporting orders is queue work.
  const lab = await requireLabStaff(db, userId, "queue:manage");
  const row = await loadBooking(db, id);
  if (!row) fail("NOT_FOUND", "Order not found.", 404);
  if (row.clinicId !== lab.id) fail("FORBIDDEN", "This order belongs to another lab.", 403);
  return { lab, row };
}

const STAMP: Partial<Record<LabStatus, "sampleCollectedAt" | "processingAt" | "completedAt">> = {
  SAMPLE_COLLECTED: "sampleCollectedAt",
  PROCESSING: "processingAt",
  COMPLETED: "completedAt",
};

/** Lab moves an order on: sample collected → processing; report ready → completed. */
export async function updateLabBookingStatus(db: PrismaClient, userId: string, id: string, raw: unknown, now = new Date()) {
  const input = parseOrFail(labStatusSchema, raw);
  const { row } = await loadForLab(db, userId, id);
  const from = row.status as LabStatus;
  const to = input.status as LabStatus;
  if (!labTransitionAllowed(from, to)) fail("INVALID_TRANSITION", `An order that is ${from.toLowerCase().replace(/_/g, " ")} can't move to ${to.toLowerCase().replace(/_/g, " ")}.`, 409);
  const stamp = STAMP[to];
  const moved = await db.labBooking.updateMany({ where: { id, status: from }, data: { status: to, ...(stamp ? { [stamp]: now } : {}) } });
  if (moved.count !== 1) fail("INVALID_STATE", "This order just changed. Please refresh.", 409);
  await db.labBookingStatusHistory.create({ data: { bookingId: id, fromStatus: from, toStatus: to, actorId: userId, note: input.note } });
  if (to === "SAMPLE_COLLECTED") {
    await notifyUser(
      db,
      {
        userId: row.patientUserId,
        kind: "lab",
        title: "Sample collected",
        body: `${row.clinic.name} has your sample. We'll tell you as soon as the report is ready.`,
        href: `/patient/lab-tests/${id}`,
      },
      { now },
    );
  }
  await db.auditLog.create({ data: { actorId: userId, action: "lab_booking.status", entityType: "lab_booking", entityId: id, metadata: { from, to } } });
  return toLabBookingDto((await loadBooking(db, id))!, now);
}

/** Lab cancels (e.g. can't collect): the patient gets a full refund. */
export async function cancelLabBookingByLab(db: PrismaClient, userId: string, id: string, raw: unknown, provider?: PaymentProvider, now = new Date()) {
  const input = parseOrFail(labCancelSchema, raw);
  const { row } = await loadForLab(db, userId, id);
  if (!labCanCancel(row.status as LabStatus)) fail("INVALID_STATE", "A finished order can't be cancelled.", 409);
  const reason = input.reason ?? "Cancelled by the lab.";
  const claimed = await db.labBooking.updateMany({
    where: { id, status: row.status },
    data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "lab", cancelReason: reason },
  });
  if (claimed.count !== 1) fail("INVALID_STATE", "This order just changed. Please refresh.", 409);
  await db.labBookingStatusHistory.create({ data: { bookingId: id, fromStatus: row.status, toStatus: "CANCELLED", actorId: userId, note: reason } });
  if (row.status === "PENDING_PAYMENT") {
    await releaseOffers(db, id, "Order cancelled by the lab.");
  } else {
    const { refundHeldPayments } = await import("../appointments/changes");
    await refundHeldPayments(db, { labBookingId: id }, 100, userId, `Lab cancelled: ${reason}`, { labBookingId: id }, provider);
    await notifyUser(
      db,
      {
        userId: row.patientUserId,
        kind: "lab",
        title: "Your lab order was cancelled",
        body: `${row.clinic.name}: ${reason} You'll get a full refund.`,
        href: `/patient/lab-tests/${id}`,
      },
      { now },
    );
  }
  await db.auditLog.create({ data: { actorId: userId, action: "lab_booking.cancelled", entityType: "lab_booking", entityId: id, metadata: { by: "lab", reason } } });
  return toLabBookingDto((await loadBooking(db, id))!, now);
}

/**
 * Report upload (PDF): saved to the patient's health record, the order
 * becomes REPORT_READY and the patient is told (inbox, push, WhatsApp).
 */
export async function uploadLabReport(
  db: PrismaClient,
  userId: string,
  id: string,
  file: { body: Buffer; fileName: string },
  now = new Date(),
) {
  const { row, lab } = await loadForLab(db, userId, id);
  if (!labReportUploadAllowed(row.status as LabStatus)) {
    fail("INVALID_STATE", row.status === "BOOKED" ? "Mark the sample as collected before uploading the report." : "This order can't take a report now.", 409);
  }
  const { addHealthRecord } = await import("../engagement/health-record");
  const { sniffRecordMime } = await import("../storage/upload-safety");
  let mime: string;
  try {
    mime = sniffRecordMime(file.body);
  } catch {
    mime = "unknown";
  }
  if (mime !== "application/pdf") fail("PDF_ONLY", "Upload the report as a PDF.", 415);
  const tests = row.items.map((i) => i.name).join(", ");
  const record = await addHealthRecord(db, row.patientUserId, {
    body: file.body,
    fileName: file.fileName.toLowerCase().endsWith(".pdf") ? file.fileName : `${file.fileName}.pdf`,
    title: `${tests} · ${lab.name}`.slice(0, 120),
    kind: "lab_report",
    familyMemberId: row.familyMemberId,
    source: "clinic",
    sourceClinicId: lab.id,
  });
  const from = row.status as LabStatus;
  await db.labBooking.update({ where: { id }, data: { status: "REPORT_READY", reportRecordId: record.id, reportReadyAt: now } });
  await db.labBookingStatusHistory.create({ data: { bookingId: id, fromStatus: from, toStatus: "REPORT_READY", actorId: userId } });
  await notifyUser(
    db,
    {
      userId: row.patientUserId,
      kind: "lab",
      title: "Your lab report is ready",
      body: `${tests} · ${lab.name}. It's saved in your health record.`,
      href: `/patient/lab-tests/${id}`,
    },
    { now, whatsapp: { template: "report_ready", params: [tests.slice(0, 60), appLink(`/patient/lab-tests/${id}`)] } },
  );
  await db.auditLog.create({ data: { actorId: userId, action: "lab_booking.report", entityType: "lab_booking", entityId: id, metadata: { recordId: record.id } } });
  return toLabBookingDto((await loadBooking(db, id))!, now);
}

/** The lab's order board: upcoming and recent orders. */
export async function listLabBookingsForLab(db: PrismaClient, userId: string, opts: { status?: string | null } = {}, now = new Date()) {
  const lab = await requireLabStaff(db, userId);
  const statuses = ["BOOKED", "SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY", "COMPLETED", "CANCELLED"] as const;
  const status = statuses.find((s) => s === opts.status);
  const rows = await db.labBooking.findMany({
    where: { clinicId: lab.id, ...(status ? { status } : { status: { not: "PENDING_PAYMENT" } }) },
    include: bookingInclude,
    orderBy: [{ slotStart: "asc" }],
    take: 1000,
  });
  const counts = await db.labBooking.groupBy({ by: ["status"], where: { clinicId: lab.id, status: { not: "PENDING_PAYMENT" } }, _count: { _all: true } });
  return {
    lab: { name: lab.name, slug: lab.slug },
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Record<string, number>,
    results: rows.map((r) => toLabBookingDto(r, now)),
  };
}

/* ---------------- Admin ---------------- */

export async function listLabBookingsAdmin(db: PrismaClient, opts: { status?: string | null } = {}) {
  const statuses = ["PENDING_PAYMENT", "BOOKED", "SAMPLE_COLLECTED", "PROCESSING", "REPORT_READY", "COMPLETED", "CANCELLED"] as const;
  const status = statuses.find((s) => s === opts.status);
  const [rows, counts, revenue] = await Promise.all([
    db.labBooking.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        status: true,
        mode: true,
        slotStart: true,
        totalPaise: true,
        couponCode: true,
        createdAt: true,
        clinic: { select: { name: true, slug: true } },
        patient: { select: { name: true } },
        items: { select: { name: true } },
      },
    }),
    db.labBooking.groupBy({ by: ["status"], _count: { _all: true } }),
    db.payment.aggregate({ where: { purpose: "LAB_TEST", status: { in: ["PAID", "PARTIALLY_REFUNDED"] } }, _sum: { amountPaise: true } }),
  ]);
  return {
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Record<string, number>,
    paidPaise: revenue._sum.amountPaise ?? 0,
    results: rows.map((r) => ({
      id: r.id,
      status: r.status,
      mode: r.mode,
      slotStart: r.slotStart.toISOString(),
      totalPaise: r.totalPaise,
      couponCode: r.couponCode,
      createdAt: r.createdAt.toISOString(),
      lab: r.clinic.name,
      patient: r.patient.name,
      tests: r.items.map((i) => i.name),
    })),
  };
}

/* ---------------- Sweep ---------------- */

/** Unpaid orders past the payment window are released (slot, coupon and credit go back). */
export async function releaseStaleLabBookings(db: PrismaClient, now = new Date()): Promise<{ released: number }> {
  const stale = await db.labBooking.findMany({
    where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now.getTime() - LAB_PENDING_PAYMENT_TTL_MS) } },
    select: { id: true },
    take: 200,
  });
  let released = 0;
  for (const b of stale) {
    const r = await db.labBooking.updateMany({
      where: { id: b.id, status: "PENDING_PAYMENT" },
      data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "system", cancelReason: "Payment not completed in time." },
    });
    if (r.count !== 1) continue;
    await db.labBookingStatusHistory.create({ data: { bookingId: b.id, fromStatus: "PENDING_PAYMENT", toStatus: "CANCELLED", note: "Payment not completed in time." } });
    await releaseOffers(db, b.id, "Payment not completed.");
    released += 1;
  }
  return { released };
}

/** Inbox item for lab staff only (no push), e.g. on a doctor suggestion. */
export async function noteForLab(db: PrismaClient, clinicId: string, title: string, body: string) {
  const members = await db.clinicMembership.findMany({ where: { clinicId }, select: { userId: true } });
  await Promise.all(members.map((m) => addInboxItem(db, { userId: m.userId, kind: "lab", title, body, href: "/clinic/lab-tests" })));
}
