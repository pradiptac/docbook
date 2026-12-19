import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { createSandboxProvider } from "../payments/provider";
import { consultWriteState, followUpWindowEnd, isDoctorInstantOnline, resolveInstantFee, splitInstantFee } from "./config";
import {
  acceptInstantConsult,
  createInstantConsult,
  expireInstantConsults,
  freeFollowUpUntil,
  postConsultMessage,
} from "./service";

/* A tiny in-memory stand-in for the Prisma calls these flows make. */

type Row = Record<string, unknown>;

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  for (const [k, cond] of Object.entries(where)) {
    if (k === "NOT" || k === "OR") continue;
    const v = row[k];
    if (cond && typeof cond === "object" && !(cond instanceof Date)) {
      const c = cond as Record<string, unknown>;
      if ("in" in c && !(c.in as unknown[]).includes(v)) return false;
      if ("not" in c && c.not === v) return false;
      if ("gt" in c && !(v instanceof Date && v > (c.gt as Date))) return false;
      if ("lt" in c && !(v instanceof Date && v < (c.lt as Date))) return false;
      if ("gte" in c && !(v instanceof Date && v >= (c.gte as Date))) return false;
    } else if (v !== cond) return false;
  }
  return true;
}

function table(rows: Row[], unique: string[] = []) {
  let seq = 0;
  return {
    rows,
    findUnique: async ({ where }: { where: Row }) => rows.find((r) => matches(r, where)) ?? null,
    findUniqueOrThrow: async ({ where }: { where: Row }) => {
      const row = rows.find((r) => matches(r, where));
      if (!row) throw new Error("not found");
      return { speciality: { name: "General Medicine", slug: "general-medicine" }, concern: null, ...row };
    },
    findFirst: async ({ where }: { where?: Row } = {}) => rows.find((r) => matches(r, where)) ?? null,
    findMany: async ({ where }: { where?: Row } = {}) => rows.filter((r) => matches(r, where)),
    count: async ({ where }: { where?: Row } = {}) => rows.filter((r) => matches(r, where)).length,
    create: async ({ data }: { data: Row }) => {
      for (const key of unique) {
        if (data[key] != null && rows.some((r) => r[key] === data[key])) {
          throw Object.assign(new Error("Unique constraint failed"), { code: "P2002", meta: { target: [key] } });
        }
      }
      const row = { id: `id_${++seq}_${rows.length}`, createdAt: new Date(), ...data };
      rows.push(row);
      return row;
    },
    update: async ({ where, data }: { where: Row; data: Row }) => {
      const row = rows.find((r) => matches(r, where));
      if (!row) throw new Error("not found");
      Object.assign(row, data);
      return row;
    },
    updateMany: async ({ where, data }: { where?: Row; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      for (const r of hit) Object.assign(r, data);
      return { count: hit.length };
    },
    groupBy: async () => [],
  };
}

const NOW = new Date("2026-12-19T06:00:00Z"); // 11:30 IST
const later = (min: number) => new Date(NOW.getTime() + min * 60_000);

function makeDb(seed: { consults?: Row[]; doctors?: Row[]; payments?: Row[]; appointments?: Row[]; admins?: string[] } = {}) {
  const notifications: Row[] = [];
  const db = {
    instantConsult: table(seed.consults ?? [], ["activeKey", "idempotencyKey"]),
    doctorProfile: table(seed.doctors ?? []),
    payment: table(seed.payments ?? []),
    appointment: table(seed.appointments ?? []),
    consultMessage: table([]),
    refund: table([]),
    auditLog: table([]),
    systemSetting: table([]),
    healthConcern: table([]),
    speciality: table([{ id: "spec_gp", slug: "general-medicine", name: "General Medicine", isActive: true, instantFeePaise: 29_900 }]),
    userRole: table((seed.admins ?? []).map((userId) => ({ userId, role: "SUPER_ADMIN" }))),
    inAppNotification: table(notifications),
    notificationPreference: table([]),
    userDevice: table([]),
    $transaction: async <T,>(fn: (tx: unknown) => Promise<T>) => fn(db),
  };
  return { db: db as unknown as PrismaClient, raw: db, notifications };
}

function doctor(id: string, userId: string, online = true): Row {
  return {
    id,
    userId,
    slug: id,
    displayName: `Dr ${id}`,
    verificationStatus: "APPROVED",
    instantConsultEnabled: true,
    instantOnlineUntil: online ? later(60) : null,
    instantStartMin: null,
    instantEndMin: null,
    instantFeePaise: null,
    followUpFreeDays: 7,
    offersTelemedicine: true,
    user: { name: `Dr ${id}` },
    specialities: [{ specialityId: "spec_gp", speciality: { name: "General Medicine" } }],
  };
}

function queued(over: Row = {}): Row {
  return {
    id: "c1",
    patientUserId: "pat",
    familyMemberId: null,
    specialityId: "spec_gp",
    feePaise: 29_900,
    platformFeePaise: 5_980,
    status: "QUEUED",
    activeKey: "pat",
    queuedAt: NOW,
    expiresAt: later(10),
    ...over,
  };
}

describe("instant consult pricing and availability", () => {
  it("prices by concern, then speciality, then the platform default", () => {
    expect(resolveInstantFee({ concernFeePaise: 19_900, specialityFeePaise: 49_900, defaultFeePaise: 39_900 })).toBe(19_900);
    expect(resolveInstantFee({ concernFeePaise: null, specialityFeePaise: 49_900, defaultFeePaise: 39_900 })).toBe(49_900);
    expect(resolveInstantFee({ defaultFeePaise: 39_900 })).toBe(39_900);
  });

  it("splits a price into whole-paise doctor and platform shares", () => {
    expect(splitInstantFee(39_900, 80)).toEqual({ doctorSharePaise: 31_920, platformFeePaise: 7_980 });
    expect(splitInstantFee(29_999, 80)).toEqual({ doctorSharePaise: 23_999, platformFeePaise: 6_000 });
    expect(splitInstantFee(10_000, 150).doctorSharePaise).toBe(10_000);
  });

  it("counts a doctor online only while switched on and inside their hours", () => {
    const base = { instantConsultEnabled: true, instantOnlineUntil: later(30), instantStartMin: null, instantEndMin: null };
    expect(isDoctorInstantOnline(base, NOW)).toBe(true);
    expect(isDoctorInstantOnline({ ...base, instantOnlineUntil: later(-1) }, NOW)).toBe(false);
    expect(isDoctorInstantOnline({ ...base, instantConsultEnabled: false }, NOW)).toBe(false);
    // 11:30 IST is outside 18:00–22:00 but inside a window that wraps midnight from 09:00.
    expect(isDoctorInstantOnline({ ...base, instantStartMin: 18 * 60, instantEndMin: 22 * 60 }, NOW)).toBe(false);
    expect(isDoctorInstantOnline({ ...base, instantStartMin: 9 * 60, instantEndMin: 2 * 60 }, NOW)).toBe(true);
  });
});

describe("accepting a consult", () => {
  it("lets only one of two doctors accepting at once win", async () => {
    const { db, raw } = makeDb({
      consults: [queued()],
      doctors: [doctor("docA", "userA"), doctor("docB", "userB")],
      payments: [{ id: "p1", instantConsultId: "c1", status: "PAID", amountPaise: 29_900 }],
    });
    const results = await Promise.allSettled([
      acceptInstantConsult(db, "userA", "c1", NOW),
      acceptInstantConsult(db, "userB", "c1", NOW),
    ]);
    const won = results.filter((r) => r.status === "fulfilled");
    const lost = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0]!.reason).toMatchObject({ code: "ALREADY_TAKEN", status: 409 });
    expect(raw.appointment.rows).toHaveLength(1);
    expect(raw.appointment.rows[0]).toMatchObject({ source: "INSTANT", status: "IN_CONSULTATION", paymentStatus: "PAID" });
    expect(raw.instantConsult.rows[0]).toMatchObject({ status: "ACTIVE" });
    expect(raw.payment.rows[0]!.appointmentId).toBe(raw.appointment.rows[0]!.id);
  });

  it("refuses after the accept deadline and for doctors who are offline", async () => {
    const { db } = makeDb({ consults: [queued({ expiresAt: later(-1) })], doctors: [doctor("docA", "userA"), doctor("docB", "userB", false)] });
    await expect(acceptInstantConsult(db, "userA", "c1", NOW)).rejects.toMatchObject({ code: "ALREADY_TAKEN" });
    await expect(acceptInstantConsult(db, "userB", "c1", NOW)).rejects.toMatchObject({ code: "NOT_ONLINE" });
  });
});

describe("accept timeout", () => {
  it("expires an unaccepted paid consult, refunds it in full and says sorry", async () => {
    const { db, raw, notifications } = makeDb({
      consults: [queued({ expiresAt: later(-1) })],
      payments: [{ id: "p1", instantConsultId: "c1", status: "PAID", amountPaise: 29_900, providerPaymentId: "pay_1", refunds: [] }],
    });
    const res = await expireInstantConsults(db, NOW, createSandboxProvider());
    expect(res.expired).toBe(1);
    expect(raw.instantConsult.rows[0]).toMatchObject({ status: "EXPIRED", activeKey: null });
    expect(raw.refund.rows).toHaveLength(1);
    expect(raw.refund.rows[0]).toMatchObject({ amountPaise: 29_900, status: "PROCESSED" });
    expect(raw.payment.rows[0]!.status).toBe("REFUNDED");
    expect(notifications.some((n) => String(n.title).startsWith("Sorry"))).toBe(true);

    // A second sweep does nothing more.
    await expireInstantConsults(db, NOW, createSandboxProvider());
    expect(raw.refund.rows).toHaveLength(1);
  });

  it("leaves consults that still have time", async () => {
    const { db, raw } = makeDb({ consults: [queued()] });
    expect((await expireInstantConsults(db, NOW, createSandboxProvider())).expired).toBe(0);
    expect(raw.instantConsult.rows[0]!.status).toBe("QUEUED");
  });
});

describe("one open consult per patient", () => {
  it("refuses a second consult while one is open", async () => {
    const { db } = makeDb({ consults: [queued()] });
    await expect(
      createInstantConsult(db, "pat", { specialitySlug: "general-medicine", idempotencyKey: "second-consult-key" }, createSandboxProvider(), NOW),
    ).rejects.toMatchObject({ code: "CONSULT_ALREADY_OPEN", status: 409 });
  });

  it("allows a new consult once the earlier one is closed", async () => {
    const { db, raw } = makeDb({ consults: [queued({ status: "COMPLETED", activeKey: null })] });
    const res = await createInstantConsult(
      db,
      "pat",
      { specialitySlug: "general-medicine", idempotencyKey: "third-consult-key" },
      createSandboxProvider(),
      NOW,
    );
    expect(res.consult).toMatchObject({ status: "PENDING_PAYMENT", feePaise: 29_900, topic: "General Medicine" });
    expect(res.checkout?.order.provider).toBe("sandbox");
    expect(raw.instantConsult.rows).toHaveLength(2);
    expect(raw.instantConsult.rows[1]).toMatchObject({ status: "PENDING_PAYMENT", activeKey: "pat", feePaise: 29_900 });
    expect(raw.payment.rows[0]).toMatchObject({ purpose: "INSTANT_CONSULT", amountPaise: 29_900 });
  });
});

describe("free follow-up window", () => {
  it("opens for the doctor's number of days after the consult ends", () => {
    expect(followUpWindowEnd(NOW, 7)?.toISOString()).toBe("2026-12-26T06:00:00.000Z");
    expect(followUpWindowEnd(NOW, 0)).toBeNull();
  });

  it("lets both sides write while open and closes after", () => {
    const done = { status: "COMPLETED", followUpUntil: later(60 * 24) };
    expect(consultWriteState(done, "patient", NOW).canWrite).toBe(true);
    expect(consultWriteState(done, "doctor", NOW).canWrite).toBe(true);
    expect(consultWriteState(done, "patient", later(60 * 25))).toEqual({ canWrite: false, reason: "follow_up_closed" });
    expect(consultWriteState({ status: "EXPIRED", followUpUntil: null }, "patient", NOW).canWrite).toBe(false);
  });

  it("makes a follow-up booking free inside the window only", async () => {
    const { db } = makeDb({
      appointments: [
        { id: "a1", doctorProfileId: "docA", patientUserId: "pat", familyMemberId: null, status: "COMPLETED", completedAt: new Date(NOW.getTime() - 3 * 86_400_000) },
      ],
    });
    const args = { doctorProfileId: "docA", patientUserId: "pat", familyMemberId: null, followUpFreeDays: 7 };
    const until = await freeFollowUpUntil(db, args, NOW);
    expect(until?.toISOString()).toBe(new Date(NOW.getTime() + 4 * 86_400_000).toISOString());
    expect(await freeFollowUpUntil(db, { ...args, followUpFreeDays: 2 }, NOW)).toBeNull();
    expect(await freeFollowUpUntil(db, { ...args, followUpFreeDays: 0 }, NOW)).toBeNull();
  });
});

describe("chat authorization", () => {
  function room(status = "ACTIVE", followUpUntil: Date | null = null) {
    return makeDb({
      admins: ["admin"],
      consults: [
        {
          ...queued({ status, followUpUntil, doctorProfileId: "docA" }),
          speciality: { name: "General Medicine", slug: "general-medicine" },
          concern: null,
          patient: { name: "Asha" },
          familyMember: null,
          doctor: { id: "docA", userId: "userA", slug: "doc-a", displayName: "Dr A", user: { name: "Dr A" }, followUpFreeDays: 7 },
          appointment: null,
        },
      ],
    });
  }

  it("hides the consult from anyone but the patient, the doctor and admins", async () => {
    const { db, raw } = room();
    await expect(postConsultMessage(db, "stranger", "c1", "hello", NOW)).rejects.toMatchObject({ status: 404 });
    await expect(postConsultMessage(db, "userB", "c1", "hello", NOW)).rejects.toMatchObject({ status: 404 });
    await expect(postConsultMessage(db, "admin", "c1", "hello", NOW)).rejects.toMatchObject({ status: 403 });
    expect(raw.consultMessage.rows).toHaveLength(0);
  });

  it("lets the patient and the assigned doctor write while active", async () => {
    const { db, raw } = room();
    await postConsultMessage(db, "pat", "c1", "I have a fever", NOW).catch(() => undefined);
    await postConsultMessage(db, "userA", "c1", "Since when?", NOW).catch(() => undefined);
    expect(raw.consultMessage.rows.map((m) => [m.fromDoctor, m.body])).toEqual([
      [false, "I have a fever"],
      [true, "Since when?"],
    ]);
  });

  it("blocks writing once the follow-up window has closed", async () => {
    const { db } = room("COMPLETED", later(-5));
    await expect(postConsultMessage(db, "pat", "c1", "one more question", NOW)).rejects.toMatchObject({ status: 403 });
  });
});
