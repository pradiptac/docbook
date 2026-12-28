import { createHash, randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { prisma as db } from "@docbook/database";
import { LOCALES, t } from "@docbook/i18n";
import {
  assignTourismCoordinator,
  changeTourismCaseStatus,
  createTourismCase,
  getTourismFee,
  getTourismFeeFinance,
  inviteTourismMember,
  answerTourismInvite,
  resolveTourismFeeRefund,
  startTourismFee,
  TOURISM_FEE_TEXT_VERSION,
  type TourismStatus,
} from ".";
import {
  createSandboxProvider,
  razorpayWebhookSignature,
} from "../payments/provider";
import { initiateRefund, processPaymentWebhook } from "../payments/service";
import { processErasureRequest, requestDataErasure } from "../privacy/service";
import { SETTINGS_DEFS, validateSettingValue } from "../settings/service";
import { getTourismFeeConfig } from "./config";
import { sweepTourismFeeRefunds, tourismFeeOffer } from "./fee";
import { TOURISM_FEE_TEXT_KEYS } from "./fee-text";
import { exportTourismData } from "./privacy";

/* Real database, sandbox gateway. Settings live in memory here, so other test
 * files and the saved values are left alone. */
const h = vi.hoisted(() => ({
  settings: new Map<string, string>(),
  refund: "ok" as "ok" | "fail" | "pending",
  refunds: [] as number[],
}));
vi.mock("../settings/service", async (original) => {
  const real = await original<typeof import("../settings/service")>();
  return {
    ...real,
    getSystemSetting: async (
      ...args: Parameters<typeof real.getSystemSetting>
    ) =>
      args[1].startsWith("tourism.")
        ? { value: h.settings.get(args[1]) ?? null, source: "database" }
        : real.getSystemSetting(...args),
  };
});
vi.mock("../payments/provider", async (original) => {
  const real = await original<typeof import("../payments/provider")>();
  const provider = {
    ...real.createSandboxProvider(),
    async createRefund(input: { amountPaise: number }) {
      h.refunds.push(input.amountPaise);
      // Long enough for a second caller to overlap.
      await new Promise((r) => setTimeout(r, 20));
      if (h.refund === "fail") throw new Error("gateway down");
      return {
        providerRefundId: `rfnd_${Math.random()}`,
        status: h.refund === "ok" ? "processed" : "pending",
      };
    },
  };
  return { ...real, getPaymentProvider: () => provider };
});

const run = `tf${Date.now().toString(36)}`;
const CONFIG = {
  "tourism.enabled": "true",
  "tourism.fee_amount": "1000",
  "tourism.fee_gst_rate": "18",
  "tourism.fee_gst_included": "false",
  "tourism.fee_refund_new": "90",
  "tourism.fee_refund_planning": "33",
  "tourism.fee_refund_confirmed": "0",
};
const TOTAL = 118_000;
const userIds: string[] = [];
const startedAt = new Date();
const phoneBase = 6_000_000_000 + Math.floor(Math.random() * 3_000_000_000);
let admin: { id: string; phone: string };
let patient: { id: string; phone: string };

async function mkUser(label: string, superAdmin = false) {
  const id = `${randomUUID().slice(0, 8)}_${run}_${label}`;
  const phone = `+91${phoneBase + userIds.length}`;
  await db.user.create({
    data: {
      id,
      name: label,
      email: `${id}@example.com`.toLowerCase(),
      phone,
      phoneVerifiedAt: new Date(),
      ...(superAdmin ? { roles: { create: { role: "SUPER_ADMIN" } } } : {}),
    },
  });
  userIds.push(id);
  return { id, phone };
}

const mkCase = (userId = patient.id) =>
  createTourismCase(db, userId, {
    treatmentInterest: "Knee replacement",
    destinationCity: "Chennai",
  });
const setStatus = (id: string, status: TourismStatus) =>
  db.tourismCase.update({ where: { id }, data: { status } });

async function start(caseId: string, userId = patient.id) {
  const offer = tourismFeeOffer((await getTourismFeeConfig(db))!);
  return startTourismFee(db, userId, caseId, { ...offer, textLanguage: "en" });
}

async function capture(paymentId: string, eventId = `evt_${randomUUID()}`) {
  const p = await db.payment.findUniqueOrThrow({ where: { id: paymentId } });
  const payload = {
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: `pay_${p.id}`,
          order_id: p.providerOrderId,
          amount: p.amountPaise,
          status: "captured",
        },
      },
    },
  };
  const rawBody = JSON.stringify(payload);
  return processPaymentWebhook(
    db,
    {
      provider: "sandbox",
      eventId,
      eventType: "payment.captured",
      rawBody,
      signature: razorpayWebhookSignature(rawBody, "sandbox_whsec"),
      payload,
    },
    createRefundingProvider(),
  );
}
/** The webhook route passes its own provider: same behaviour as the mocked one. */
function createRefundingProvider() {
  return {
    ...createSandboxProvider(),
    async createRefund(input: { amountPaise: number }) {
      h.refunds.push(input.amountPaise);
      if (h.refund === "fail") throw new Error("gateway down");
      return {
        providerRefundId: `rfnd_${Math.random()}`,
        status: "processed" as const,
      };
    },
  };
}

let refundNo = 0;
/** What the gateway says later about a refund it first called "pending". */
function refundEvent(
  kind: "processed" | "failed",
  refundId: string,
  input: { createdAt?: number; eventId?: string; signature?: string } = {},
) {
  const payload = {
    event: `refund.${kind}`,
    payload: {
      refund: {
        entity: {
          id: refundId,
          created_at: input.createdAt ?? Math.floor(Date.now() / 1000),
        },
      },
    },
  };
  const rawBody = JSON.stringify(payload);
  return processPaymentWebhook(
    db,
    {
      provider: "sandbox",
      eventId: input.eventId ?? `${run}_refund_${refundNo++}`,
      eventType: payload.event,
      rawBody,
      signature:
        input.signature ?? razorpayWebhookSignature(rawBody, "sandbox_whsec"),
      payload,
    },
    createRefundingProvider(),
  );
}

async function paidCase(status?: TourismStatus) {
  const c = await mkCase();
  const { paymentId } = await start(c.id);
  await capture(paymentId);
  if (status) await setStatus(c.id, status);
  return { caseId: c.id, paymentId };
}
const feesOf = (caseId: string) =>
  db.tourismFee.findMany({
    where: { caseId },
    include: { payments: { include: { refunds: true, invoice: true } } },
    orderBy: { createdAt: "asc" },
  });
const cancel = (caseId: string, by = patient.id) =>
  changeTourismCaseStatus(db, by, caseId, {
    to: "CANCELLED",
    closureReason: "Not possible",
  });

beforeAll(async () => {
  patient = await mkUser("patient");
  admin = await mkUser("admin", true);
});

beforeEach(async () => {
  h.settings = new Map(Object.entries(CONFIG));
  h.refund = "ok";
  h.refunds = [];
  // Three open requests per patient is the limit.
  await db.tourismCase.updateMany({
    where: { patientUserId: { in: userIds } },
    data: { status: "CLOSED" },
  });
});

afterAll(async () => {
  const payments = await db.payment.findMany({
    where: { payerUserId: { in: userIds } },
    select: { id: true, providerOrderId: true, tourismFeeId: true },
  });
  const ids = payments.flatMap((p) => [p.id, p.tourismFeeId ?? p.id]);
  await db.auditLog.deleteMany({
    where: { OR: [{ entityId: { in: ids } }, { actorId: { in: userIds } }] },
  });
  await db.webhookEvent.deleteMany({
    where: { eventId: { startsWith: `${run}_refund_` } },
  });
  for (const p of payments) {
    await db.webhookEvent.deleteMany({
      where: {
        payload: {
          path: ["payload", "payment", "entity", "id"],
          equals: `pay_${p.id}`,
        },
      },
    });
  }
  await db.invoice.deleteMany({
    where: { payment: { payerUserId: { in: userIds } } },
  });
  await db.refund.deleteMany({
    where: { payment: { payerUserId: { in: userIds } } },
  });
  await db.payment.deleteMany({ where: { payerUserId: { in: userIds } } });
  await db.privacyRequest.deleteMany({ where: { userId: { in: userIds } } });
  // A failed refund tells every Super Admin, those of this database too.
  await db.inAppNotification.deleteMany({
    where: {
      href: "/admin/payments",
      title: { contains: "refund" },
      createdAt: { gte: startedAt },
    },
  });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("settings", () => {
  it("are listed, and refuse values out of range", () => {
    const listed = Object.values(SETTINGS_DEFS)
      .flat()
      .map((d) => d.key);
    for (const key of Object.keys(CONFIG)) expect(listed).toContain(key);
    const bad = {
      amount: ["0", "-5", "1.234", "500001", "1e3", "abc"],
      gst_rate: ["17", "-1", "100"],
      gst_included: ["yes"],
      refund_new: ["101", "-1", "5.5", "x"],
      refund_planning: ["101"],
      refund_confirmed: ["1000"],
    };
    for (const [k, values] of Object.entries(bad)) {
      for (const v of values) {
        expect(
          validateSettingValue(`tourism.fee_${k}`, v),
          `${k} ${v}`,
        ).toEqual(expect.any(String));
      }
    }
    for (const [k, v] of Object.entries(CONFIG)) {
      expect(validateSettingValue(k, v), k).toBeNull();
    }
    expect(validateSettingValue("tourism.fee_gst_rate", "0")).toBeNull();
    expect(validateSettingValue("tourism.fee_amount", "2500.50")).toBeNull();
  });

  it("offer nothing until amount, GST and all refund shares are set", async () => {
    const c = await mkCase();
    for (const key of Object.keys(CONFIG)) {
      if (key === "tourism.enabled" || key.endsWith("gst_included")) continue;
      h.settings = new Map(Object.entries(CONFIG));
      h.settings.delete(key);
      expect(await getTourismFee(db, patient.id, c.id), key).toMatchObject({
        offer: null,
        fees: [],
      });
      await expect(
        startTourismFee(db, patient.id, c.id, {
          key: "x",
          textVersion: "1",
          textLanguage: "en",
        }),
      ).rejects.toMatchObject({ status: 409 });
    }
    expect(await feesOf(c.id)).toHaveLength(0);
  });

  it("work out GST on top, inside and at zero, in whole paise", () => {
    const shares = {
      refundNewPct: 1,
      refundPlanningPct: 1,
      refundConfirmedPct: 1,
    };
    const offer = (
      amountPaise: number,
      gstRateBps: number,
      gstIncluded: boolean,
    ) => tourismFeeOffer({ amountPaise, gstRateBps, gstIncluded, ...shares });
    expect(offer(100_000, 1800, false)).toMatchObject({
      feePaise: 100_000,
      gstPaise: 18_000,
      totalPaise: 118_000,
    });
    expect(offer(100_000, 1800, true)).toMatchObject({
      feePaise: 84_746,
      gstPaise: 15_254,
      totalPaise: 100_000,
    });
    expect(offer(100_000, 0, false)).toMatchObject({
      feePaise: 100_000,
      gstPaise: 0,
      totalPaise: 100_000,
    });
    for (let p = 100; p < 200_000; p += 1_237) {
      const o = offer(p, 1200, false);
      expect(o.feePaise + o.gstPaise).toBe(o.totalPaise);
      expect(Number.isInteger(o.gstPaise)).toBe(true);
    }
  });
});

describe("the words agreed to", () => {
  /** Never change an old line: saved fees point to it. Add one per version. */
  const WORDS: Record<string, string> = { "1": "6c36638e130f0e0a" };
  it("have a new version whenever they change, and are translated", () => {
    const words = LOCALES.map((l) => TOURISM_FEE_TEXT_KEYS.map((k) => t(l, k)));
    const hash = createHash("sha256")
      .update(JSON.stringify([LOCALES, words]))
      .digest("hex")
      .slice(0, 16);
    expect(hash).toBe(WORDS[TOURISM_FEE_TEXT_VERSION]);
    for (const key of TOURISM_FEE_TEXT_KEYS) {
      for (const l of LOCALES) {
        if (l !== "en") expect(t(l, key), `${l} ${key}`).not.toBe(t("en", key));
      }
    }
  });
});

describe("paying", () => {
  it("saves the terms, issues one GST invoice and never activates a subscription", async () => {
    const subscriptions = await db.subscription.count();
    const c = await mkCase();
    const { paymentId } = await start(c.id);
    const eventId = `evt_${randomUUID()}`;
    expect(await capture(paymentId, eventId)).toMatchObject({
      status: "PROCESSED",
    });
    // The same delivery again, and a new event for the same capture.
    expect(await capture(paymentId, eventId)).toMatchObject({
      status: "DUPLICATE",
    });
    expect(await capture(paymentId)).toMatchObject({ status: "DUPLICATE" });

    const [fee] = await feesOf(c.id);
    expect(fee).toMatchObject({
      state: "PAID",
      feePaise: 100_000,
      gstPaise: 18_000,
      totalPaise: TOTAL,
      refundNewPct: 90,
      textVersion: TOURISM_FEE_TEXT_VERSION,
      textLanguage: "en",
    });
    const [p] = fee!.payments;
    expect(p).toMatchObject({
      status: "PAID",
      purpose: "COORDINATION_FEE",
      subscriptionId: null,
      amountPaise: TOTAL,
    });
    const lines = await db.invoiceLine.findMany({
      where: { invoiceId: p!.invoice!.id },
    });
    expect(lines.reduce((s, l) => s + l.amountPaise, 0)).toBe(TOTAL);
    expect(await db.subscription.count()).toBe(subscriptions);
    expect(
      await db.tourismCaseEvent.count({
        where: { caseId: c.id, type: "fee_paid" },
      }),
    ).toBe(1);
    // Paid: no second fee.
    await expect(start(c.id)).rejects.toMatchObject({ status: 409 });
    expect(await getTourismFee(db, patient.id, c.id)).toMatchObject({
      offer: null,
      fees: [{ status: "PAID", invoiceId: p!.invoice!.id }],
      cancelRefundPaise: 106_200,
    });
  });

  it("refuses a wrong signature", async () => {
    const c = await mkCase();
    const { paymentId } = await start(c.id);
    const p = await db.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const payload = {
      payload: {
        payment: { entity: { id: "x", order_id: p.providerOrderId } },
      },
    };
    await expect(
      processPaymentWebhook(
        db,
        {
          provider: "sandbox",
          eventId: `evt_${randomUUID()}`,
          eventType: "payment.captured",
          rawBody: JSON.stringify(payload),
          signature: "bad",
          payload,
        },
        createSandboxProvider(),
      ),
    ).resolves.toMatchObject({ status: "FAILED" });
    expect((await feesOf(c.id))[0]!.state).toBe("PENDING");
  });

  it("gives the same payment to many starts at once", async () => {
    const c = await mkCase();
    const all = await Promise.all(Array.from({ length: 6 }, () => start(c.id)));
    expect(new Set(all.map((r) => r.paymentId)).size).toBe(1);
    const fees = await feesOf(c.id);
    expect(fees).toHaveLength(1);
    expect(fees[0]!.payments).toHaveLength(1);
    expect(fees[0]!.payments[0]!.providerOrderId).toBeTruthy();
  });

  it("counts many deliveries of a capture at once only once", async () => {
    const c = await mkCase();
    const { paymentId } = await start(c.id);
    await Promise.all(Array.from({ length: 5 }, () => capture(paymentId)));
    const [fee] = await feesOf(c.id);
    expect(fee!.state).toBe("PAID");
    expect(h.refunds).toEqual([]);
    expect(
      await db.tourismCaseEvent.count({
        where: { caseId: c.id, type: "fee_paid" },
      }),
    ).toBe(1);
  });

  it("keeps the old terms on what is paid and asks again after a change", async () => {
    const c = await mkCase();
    const first = await start(c.id);
    const seen = tourismFeeOffer((await getTourismFeeConfig(db))!);
    h.settings.set("tourism.fee_amount", "2000");
    await expect(
      startTourismFee(db, patient.id, c.id, { ...seen, textLanguage: "en" }),
    ).rejects.toMatchObject({ status: 409 });
    const second = await start(c.id);
    expect(second.paymentId).not.toBe(first.paymentId);
    await capture(second.paymentId);
    // The first window was still open somewhere and gets paid too.
    await capture(first.paymentId);
    const [old, current] = await feesOf(c.id);
    expect(old).toMatchObject({
      state: "REFUNDED",
      refundStage: "late",
      totalPaise: TOTAL,
    });
    expect(old!.payments[0]).toMatchObject({
      status: "REFUNDED",
      invoice: null,
    });
    expect(current).toMatchObject({ state: "PAID", totalPaise: 236_000 });
    expect(h.refunds).toEqual([TOTAL]);
    h.settings.set("tourism.fee_refund_new", "0");
    expect((await getTourismFee(db, patient.id, c.id))!.cancelRefundPaise).toBe(
      212_400,
    );
  });

  it("is only for the patient; helpers see nothing and staff no receipt", async () => {
    const { caseId } = await paidCase();
    const helper = await mkUser("helper");
    await inviteTourismMember(db, patient.id, caseId, {
      phone: helper.phone,
      role: "COMPANION",
    });
    const member = await db.tourismCaseMember.findFirstOrThrow({
      where: { caseId, userId: helper.id },
    });
    await answerTourismInvite(db, helper.id, member.id, "accept");
    expect(await getTourismFee(db, helper.id, caseId)).toBeNull();
    await expect(start(caseId, helper.id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(start(caseId, admin.id)).rejects.toMatchObject({
      status: 403,
    });
    const other = await mkUser("other");
    await expect(getTourismFee(db, other.id, caseId)).rejects.toMatchObject({
      status: 404,
    });
    const staff = await getTourismFee(db, admin.id, caseId);
    expect(staff).toMatchObject({
      fees: [{ status: "PAID", invoiceId: null }],
      cancelRefundPaise: TOTAL,
    });
    expect(JSON.stringify(staff)).not.toMatch(/pay_|order_/);
  });

  it("never holds up the trip", async () => {
    const c = await mkCase();
    await assignTourismCoordinator(db, admin.id, c.id, admin.id);
    for (const to of [
      "TRIAGE",
      "PROVIDER_MATCHING",
      "OPTIONS_READY",
      "CONFIRMED",
      "IN_PROGRESS",
      "CLOSED",
    ] as const) {
      await changeTourismCaseStatus(db, admin.id, c.id, { to });
    }
    expect(
      (await db.tourismCase.findUniqueOrThrow({ where: { id: c.id } })).status,
    ).toBe("CLOSED");
  });
});

describe("giving back", () => {
  it.each([
    ["SUBMITTED", 106_200, "PARTIALLY_REFUNDED"],
    ["OPTIONS_READY", 38_940, "PARTIALLY_REFUNDED"],
    ["CONFIRMED", 0, "PAID"],
  ] as const)(
    "pays back the agreed share when the patient cancels at %s",
    async (status, back, payment) => {
      const { caseId } = await paidCase(status);
      expect(
        (await getTourismFee(db, patient.id, caseId))!.cancelRefundPaise,
      ).toBe(back);
      await cancel(caseId);
      const [fee] = await feesOf(caseId);
      expect(fee!.state).toBe(back ? "REFUNDED" : "PAID");
      expect(fee!.refundDuePaise).toBe(back);
      expect(fee!.payments[0]!.status).toBe(payment);
      expect(h.refunds).toEqual(back ? [back] : []);
    },
  );

  it("uses the stage a paused trip came from", async () => {
    const { caseId } = await paidCase();
    await db.tourismCase.update({
      where: { id: caseId },
      data: { status: "PAUSED", pausedFromStatus: "TRIAGE" },
    });
    await cancel(caseId);
    expect(h.refunds).toEqual([38_940]);
  });

  it("pays back everything when staff cancel, and nothing after a finished trip", async () => {
    const a = await paidCase("CONFIRMED");
    await cancel(a.caseId, admin.id);
    expect(h.refunds).toEqual([TOTAL]);
    expect((await feesOf(a.caseId))[0]!.payments[0]!.status).toBe("REFUNDED");

    const b = await paidCase("IN_PROGRESS");
    await changeTourismCaseStatus(db, admin.id, b.caseId, { to: "CLOSED" });
    expect((await feesOf(b.caseId))[0]!.state).toBe("PAID");
    expect(h.refunds).toEqual([TOTAL]);
  });

  it("counts what an admin already sent back, and never goes above what was paid", async () => {
    const { caseId, paymentId } = await paidCase();
    await initiateRefund(db, admin.id, paymentId, {
      amountPaise: 100_000,
      reason: "Goodwill",
    });
    h.refunds = [];
    await cancel(caseId);
    expect(h.refunds).toEqual([6_200]);
    const refunded = await db.refund.aggregate({
      where: { paymentId },
      _sum: { amountPaise: true },
    });
    expect(refunded._sum.amountPaise).toBe(106_200);
  });

  it("does not lose money that arrives after the trip ended", async () => {
    const c = await mkCase();
    const { paymentId } = await start(c.id);
    await cancel(c.id);
    const [before] = await feesOf(c.id);
    expect(before).toMatchObject({
      state: "VOID",
      payments: [{ status: "FAILED" }],
    });
    // Off by now: money still moves.
    h.settings.set("tourism.enabled", "false");
    await capture(paymentId);
    const [fee] = await feesOf(c.id);
    expect(fee).toMatchObject({
      state: "REFUNDED",
      refundStage: "late",
      refundDuePaise: TOTAL,
    });
    expect(h.refunds).toEqual([TOTAL]);
  });

  it("settles a payment and a cancel at the same moment either way", async () => {
    for (let i = 0; i < 4; i += 1) {
      const c = await mkCase();
      const { paymentId } = await start(c.id);
      h.refunds = [];
      await Promise.all([capture(paymentId), cancel(c.id)]);
      const [fee] = await feesOf(c.id);
      expect(fee!.state).toBe("REFUNDED");
      expect(h.refunds).toHaveLength(1);
      expect(h.refunds[0]).toBe(fee!.refundStage === "late" ? TOTAL : 106_200);
    }
  });

  it("asks an admin after a failed refund, who can send it once more", async () => {
    const { caseId } = await paidCase();
    h.refund = "fail";
    // The cancel itself goes through.
    await cancel(caseId);
    const [fee] = await feesOf(caseId);
    expect(fee!.state).toBe("REFUND_FAILED");
    await sweepTourismFeeRefunds(db, new Date(Date.now() + 86_400_000));
    expect(h.refunds).toHaveLength(1);
    expect(
      await db.inAppNotification.count({
        where: { userId: admin.id, href: "/admin/payments" },
      }),
    ).toBeGreaterThan(0);
    expect(
      (await getTourismFeeFinance(db, admin.id)).checks.find(
        (x) => x.id === fee!.id,
      ),
    ).toMatchObject({ leftPaise: 106_200 });
    await expect(
      resolveTourismFeeRefund(db, patient.id, fee!.id, "retry"),
    ).rejects.toMatchObject({ status: 403 });

    h.refund = "ok";
    const tries = await Promise.allSettled([
      resolveTourismFeeRefund(db, admin.id, fee!.id, "retry"),
      resolveTourismFeeRefund(db, admin.id, fee!.id, "retry"),
    ]);
    expect(tries.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(h.refunds).toHaveLength(2);
    expect((await feesOf(caseId))[0]!.state).toBe("REFUNDED");
  });

  it("can be recorded by an admin who saw it at the gateway", async () => {
    const { caseId } = await paidCase();
    h.refund = "fail";
    await cancel(caseId);
    const [fee] = await feesOf(caseId);
    await resolveTourismFeeRefund(db, admin.id, fee!.id, "done");
    const [after] = await feesOf(caseId);
    expect(after).toMatchObject({
      state: "REFUNDED",
      payments: [
        {
          status: "PARTIALLY_REFUNDED",
          refunds: [{ amountPaise: 106_200, status: "PROCESSED" }],
        },
      ],
    });
    expect(h.refunds).toHaveLength(1);
  });

  it("sends in the sweep what was left behind, and flags what got stuck", async () => {
    const a = await paidCase();
    const b = await paidCase();
    const old = new Date(Date.now() - 3_600_000);
    await db.tourismFee.updateMany({
      where: { caseId: a.caseId },
      data: { state: "REFUND_DUE", refundDuePaise: 500, refundStateAt: old },
    });
    await db.tourismFee.updateMany({
      where: { caseId: b.caseId },
      data: {
        state: "REFUND_SENDING",
        refundDuePaise: 500,
        refundStateAt: old,
      },
    });
    h.settings.set("tourism.enabled", "false");
    await Promise.all([sweepTourismFeeRefunds(db), sweepTourismFeeRefunds(db)]);
    expect(h.refunds).toEqual([500]);
    expect((await feesOf(a.caseId))[0]!.state).toBe("REFUNDED");
    expect((await feesOf(b.caseId))[0]!.state).toBe("REFUND_FAILED");
  });

  it("shows a refund the gateway has not finished as on its way", async () => {
    const { caseId } = await paidCase();
    h.refund = "pending";
    await cancel(caseId);
    expect(await getTourismFee(db, patient.id, caseId)).toMatchObject({
      offer: null,
      fees: [{ status: "REFUND_ON_WAY", refundedPaise: 106_200 }],
    });
  });
});

describe("what the gateway says about a refund later", () => {
  const refundOf = async (caseId: string) => {
    const [fee] = await feesOf(caseId);
    return {
      fee: fee!,
      payment: fee!.payments[0]!,
      all: fee!.payments[0]!.refunds,
    };
  };

  it("finishes a pending refund, once, and an old failure cannot undo that twice", async () => {
    h.refund = "pending";
    const { caseId } = await paidCase();
    await cancel(caseId);
    const { all } = await refundOf(caseId);
    expect(all).toMatchObject([{ status: "PENDING" }]);
    const id = all[0]!.providerRefundId!;
    for (let i = 0; i < 2; i++) {
      expect(await refundEvent("processed", id)).toMatchObject({
        status: "PROCESSED",
      });
    }
    const after = await refundOf(caseId);
    expect(after.all).toMatchObject([{ status: "PROCESSED" }]);
    expect(after.fee.state).toBe("REFUNDED");
    expect(h.refunds).toHaveLength(1);
  });

  it("asks an admin after a failure, and sending again pays exactly once more", async () => {
    h.refund = "pending";
    const { caseId } = await paidCase();
    await cancel(caseId);
    const id = (await refundOf(caseId)).all[0]!.providerRefundId!;
    await refundEvent("failed", id);
    const failed = await refundOf(caseId);
    expect(failed.fee.state).toBe("REFUND_FAILED");
    expect(failed.payment.status).toBe("PAID");
    expect(failed.all).toMatchObject([{ status: "FAILED" }]);
    // Late news of the failed one changes nothing any more.
    await refundEvent("processed", id);
    expect((await refundOf(caseId)).fee.state).toBe("REFUND_FAILED");

    h.refund = "ok";
    await resolveTourismFeeRefund(db, admin.id, failed.fee.id, "retry");
    const sent = await refundOf(caseId);
    expect(sent.fee.state).toBe("REFUNDED");
    expect(sent.all.filter((r) => r.status !== "FAILED")).toMatchObject([
      { status: "PROCESSED", amountPaise: 106_200 },
    ]);
    // The same failure once more is about the old refund, not the new one.
    await refundEvent("failed", id);
    expect((await refundOf(caseId)).fee.state).toBe("REFUNDED");
    await expect(
      resolveTourismFeeRefund(db, admin.id, failed.fee.id, "retry"),
    ).rejects.toMatchObject({ status: 409 });
    expect(h.refunds).toEqual([106_200, 106_200]);
  });

  it("asks for an event again that came before our own row, and ignores refunds made by hand", async () => {
    const eventId = `${run}_refund_early`;
    const early = await refundEvent("processed", "rfnd_not_ours", { eventId });
    expect(early.status).toBe("FAILED"); // The route answers 400: sent again.
    expect(
      (
        await refundEvent("processed", "rfnd_not_ours", {
          eventId,
          createdAt: Math.floor(Date.now() / 1000) - 3600,
        })
      ).status,
    ).toBe("IGNORED");
  });

  it("needs the gateway's signature", async () => {
    h.refund = "pending";
    const { caseId } = await paidCase();
    await cancel(caseId);
    const id = (await refundOf(caseId)).all[0]!.providerRefundId!;
    await refundEvent("failed", id, { signature: "bad" }).catch(() => null);
    expect((await refundOf(caseId)).all).toMatchObject([{ status: "PENDING" }]);
  });

  it("leaves the status of other payments alone when one fails", async () => {
    const payment = await db.payment.create({
      data: {
        provider: "sandbox",
        amountPaise: 50_000,
        status: "REFUNDED",
        purpose: "APPOINTMENT",
        idempotencyKey: randomUUID(),
        payerUserId: patient.id,
        refunds: {
          create: {
            amountPaise: 50_000,
            status: "PROCESSED",
            providerRefundId: `rfnd_${run}_visit`,
          },
        },
      },
    });
    await refundEvent("failed", `rfnd_${run}_visit`);
    expect(
      await db.payment.findUniqueOrThrow({
        where: { id: payment.id },
        include: { refunds: true },
      }),
    ).toMatchObject({ status: "REFUNDED", refunds: [{ status: "FAILED" }] });
    expect(
      await db.auditLog.count({
        where: { entityId: payment.id, action: "payment.refund_failed" },
      }),
    ).toBe(1);
  });
});

describe("the refund shown before cancelling", () => {
  const cancelSeeing = (caseId: string, cancelRefundPaise?: number | null) =>
    changeTourismCaseStatus(db, patient.id, caseId, {
      to: "CANCELLED",
      cancelRefundPaise,
    });

  it("must still be right, or nothing is cancelled", async () => {
    const { caseId } = await paidCase();
    const seen = (await getTourismFee(db, patient.id, caseId))!
      .cancelRefundPaise!;
    await setStatus(caseId, "PROVIDER_MATCHING");
    await expect(cancelSeeing(caseId, seen)).rejects.toMatchObject({
      status: 409,
      code: "REFUND_CHANGED",
    });
    await expect(cancelSeeing(caseId, null)).rejects.toMatchObject({
      code: "REFUND_CHANGED",
    });
    expect((await feesOf(caseId))[0]!.state).toBe("PAID");
    const now = (await getTourismFee(db, patient.id, caseId))!
      .cancelRefundPaise!;
    expect(now).toBeLessThan(seen);
    expect((await cancelSeeing(caseId, now)).status).toBe("CANCELLED");
    expect(h.refunds).toEqual([now]);
  });

  it("is not needed without a fee, nor from an older app", async () => {
    const free = await mkCase();
    await expect(cancelSeeing(free.id, 100)).rejects.toMatchObject({
      code: "REFUND_CHANGED",
    });
    expect((await cancelSeeing(free.id, null)).status).toBe("CANCELLED");
    const { caseId } = await paidCase();
    expect((await cancelSeeing(caseId)).status).toBe("CANCELLED");
  });
});

describe("money reports, export and erasure", () => {
  it("is apart from doctors' payouts and in the finance summary", async () => {
    const before = await getTourismFeeFinance(db, admin.id);
    const { caseId } = await paidCase();
    await cancel(caseId);
    const after = await getTourismFeeFinance(db, admin.id);
    expect(after.collectedPaise - before.collectedPaise).toBe(TOTAL);
    expect(after.gstPaise - before.gstPaise).toBe(18_000);
    expect(after.refundedPaise - before.refundedPaise).toBe(106_200);
    expect(after.keptPaise - before.keptPaise).toBe(11_800);
    // Payouts take APPOINTMENT payments that have a visit: this one is neither.
    const [fee] = await feesOf(caseId);
    expect(fee!.payments[0]).toMatchObject({
      purpose: "COORDINATION_FEE",
      appointmentId: null,
      settlementId: null,
    });
    await expect(getTourismFeeFinance(db, patient.id)).rejects.toMatchObject({
      status: 403,
    });
  });

  it("is exported, and erasure gives back the share and keeps the record", async () => {
    const leaving = await mkUser("leaving");
    const c = await mkCase(leaving.id);
    const { paymentId } = await start(c.id, leaving.id);
    await capture(paymentId);
    expect(JSON.stringify(await exportTourismData(db, leaving.id))).toContain(
      `"coordinationFees":[{"state":"PAID"`,
    );
    const request = await requestDataErasure(db, leaving.id);
    await processErasureRequest(db, request.id, admin.id);
    const [due] = await feesOf(c.id);
    expect(due).toMatchObject({ state: "REFUND_DUE", refundDuePaise: 106_200 });
    await sweepTourismFeeRefunds(db, new Date(Date.now() + 600_000));
    const [fee] = await feesOf(c.id);
    expect(fee!.state).toBe("REFUNDED");
    expect(fee!.payments[0]!.invoice).toBeTruthy();
  });
});
