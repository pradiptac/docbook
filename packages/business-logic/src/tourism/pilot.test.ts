import { randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { prisma, type PrismaClient } from "@docbook/database";
import {
  createTourismCase,
  getTourismReadiness,
  getTourismReport,
  isTourismIntakeFull,
  listOpenTourismCities,
  listTourismCities,
  updateTourismCase,
  type TourismStatus,
} from ".";
import { SETTINGS_DEFS, validateSettingValue } from "../settings/service";

/* Real database. Settings live in memory here, so other test files and the
 * saved values are left alone. The report looks at a week in 2001 that only
 * these tests write to, and the limit counts the trips of these users only. */
const h = vi.hoisted(() => ({ settings: new Map<string, string>() }));
vi.mock("../settings/service", async (original) => {
  const real = await original<typeof import("../settings/service")>();
  return {
    ...real,
    getSystemSetting: async (
      ...args: Parameters<typeof real.getSystemSetting>
    ) =>
      /^(tourism|payments)\./.test(args[1])
        ? { value: h.settings.get(args[1]) ?? null, source: "database" }
        : real.getSystemSetting(...args),
  };
});

const userIds: string[] = [];
const db = prisma.$extends({
  query: {
    tourismCase: {
      count: ({ args, query }) =>
        query({
          ...args,
          where: {
            AND: [args.where ?? {}, { patientUserId: { in: userIds } }],
          },
        }),
    },
  },
}) as unknown as PrismaClient;

const run = `tp${Date.now().toString(36)}`;
const OPEN_CITY = `${run} Openpur`;
const OTHER_CITY = `${run} Closedpur`;
let admin: string;
let coordinator: string;

async function mkUser(label: string, extra: object = {}) {
  const id = `${randomUUID().slice(0, 8)}_${run}_${label}`;
  await db.user.create({
    data: {
      id,
      name: `Secret ${label}`,
      email: `${id}@example.com`.toLowerCase(),
      ...extra,
    },
  });
  userIds.push(id);
  return id;
}
const mkCase = (userId: string, destinationCity: string | null) =>
  createTourismCase(db, userId, {
    treatmentInterest: "Knee replacement",
    destinationCity,
    cityUndecided: destinationCity === null,
  });

beforeAll(async () => {
  admin = await mkUser("admin", { roles: { create: { role: "SUPER_ADMIN" } } });
  coordinator = await mkUser("coordinator", {
    roles: { create: { role: "TOURISM_COORDINATOR" } },
  });
  for (const city of [OPEN_CITY, OTHER_CITY]) {
    const id = await mkUser("doctor");
    await db.doctorProfile.create({
      data: {
        userId: id,
        slug: id,
        verificationStatus: "APPROVED",
        displayName: `Dr ${run}`,
        locations: {
          create: {
            name: "Rooms",
            addressLine1: "1 Test Road",
            city,
            state: "Tamil Nadu",
            pinCode: "600001",
          },
        },
      },
    });
  }
});
beforeEach(() => {
  h.settings = new Map([["tourism.enabled", "true"]]);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  const mine = { payerUserId: { in: userIds } };
  await db.refund.deleteMany({ where: { payment: mine } });
  await db.payment.deleteMany({ where: mine });
  await db.labBooking.deleteMany({
    where: { patientUserId: { in: userIds } },
  });
  await db.clinic.deleteMany({ where: { slug: run } });
  await db.tourismFee.deleteMany({ where: { patientUserId: { in: userIds } } });
  await db.tourismCase.deleteMany({
    where: { patientUserId: { in: userIds } },
  });
});
afterAll(async () => {
  await db.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await db.tourismPartner.deleteMany({
    where: { ownerUserId: { in: userIds } },
  });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
});

describe("the settings", () => {
  it("are listed, and refuse what makes no sense", () => {
    const listed = SETTINGS_DEFS.labs.map((d) => d.key);
    expect(listed).toEqual(
      expect.arrayContaining([
        "tourism.pilot_cities",
        "tourism.max_open_cases",
      ]),
    );
    for (const v of ["-1", "1.5", "ten", "100001", "9999999"]) {
      expect(validateSettingValue("tourism.max_open_cases", v), v).toBeTruthy();
    }
    for (const v of ["0", "20", "100000"]) {
      expect(validateSettingValue("tourism.max_open_cases", v), v).toBeNull();
    }
    expect(
      validateSettingValue("tourism.pilot_cities", "Chennai\nPune"),
    ).toBeNull();
    expect(
      validateSettingValue("tourism.pilot_cities", "x".repeat(81)),
    ).toBeTruthy();
  });
});

describe("cities open for new requests", () => {
  it("limits nothing while blank", async () => {
    const patient = await mkUser("patient");
    expect(await listOpenTourismCities(db)).toEqual(
      await listTourismCities(db),
    );
    expect((await mkCase(patient, OTHER_CITY)).destinationCity).toBe(
      OTHER_CITY,
    );
  });

  it("refuses another city, also when a request is changed to it", async () => {
    const patient = await mkUser("patient");
    const before = await mkCase(patient, OTHER_CITY);
    h.settings.set("tourism.pilot_cities", ` ${OPEN_CITY.toUpperCase()} \n`);

    expect(await listOpenTourismCities(db)).toEqual([OPEN_CITY]);
    // Partners still choose from every city.
    expect(await listTourismCities(db)).toContain(OTHER_CITY);

    await expect(mkCase(patient, OTHER_CITY)).rejects.toMatchObject({
      code: "CITY_NOT_OPEN",
      status: 409,
    });
    const unsure = await mkCase(patient, null);
    const open = await mkCase(patient, OPEN_CITY);
    const change = (id: string, destinationCity: string) =>
      updateTourismCase(db, patient, id, {
        treatmentInterest: "Hip replacement",
        destinationCity,
      });
    for (const c of [unsure, open]) {
      await expect(change(c.id, OTHER_CITY)).rejects.toMatchObject({
        code: "CITY_NOT_OPEN",
      });
    }
    // A request from before keeps its city and can still be changed.
    expect((await change(before.id, OTHER_CITY)).treatmentInterest).toBe(
      "Hip replacement",
    );
  });
});

describe("the limit on open trips", () => {
  it("gives the last places once each when many ask together", async () => {
    const patients = await Promise.all(
      Array.from({ length: 8 }, (_, i) => mkUser(`p${i}`)),
    );
    h.settings.set("tourism.max_open_cases", "3");
    expect(await isTourismIntakeFull(db)).toBe(false);
    const results = await Promise.allSettled(
      patients.map((p) => mkCase(p, OPEN_CITY)),
    );
    const taken = results.filter((r) => r.status === "fulfilled");
    expect(taken).toHaveLength(3);
    for (const r of results) {
      if (r.status === "rejected") {
        expect(r.reason).toMatchObject({ code: "INTAKE_FULL", status: 409 });
      }
    }
    expect(await isTourismIntakeFull(db)).toBe(true);

    // Trips that exist carry on, and one that ends makes room.
    const first = taken[0]!.value;
    const owner = (
      await db.tourismCase.findUniqueOrThrow({ where: { id: first.id } })
    ).patientUserId;
    await updateTourismCase(db, owner, first.id, {
      treatmentInterest: "Hip replacement",
      destinationCity: OPEN_CITY,
    });
    await db.tourismCase.update({
      where: { id: first.id },
      data: { status: "CANCELLED" },
    });
    await mkCase(owner, OPEN_CITY);
    await expect(mkCase(owner, OPEN_CITY)).rejects.toMatchObject({
      code: "INTAKE_FULL",
    });
  }, 30_000);

  it("0 stops new requests, blank and nonsense do not", async () => {
    const patient = await mkUser("patient");
    h.settings.set("tourism.max_open_cases", "0");
    await expect(mkCase(patient, OPEN_CITY)).rejects.toMatchObject({
      code: "INTAKE_FULL",
    });
    h.settings.set("tourism.max_open_cases", "many");
    await mkCase(patient, OPEN_CITY);
  });
});

/* 15/06/2001, noon in India. */
const NOW = new Date("2001-06-15T06:30:00Z");
const ago = (days: number, hours = 0) =>
  new Date(NOW.getTime() - days * 86_400_000 + hours * 3_600_000);

type Seed = {
  patient: string;
  status?: TourismStatus;
  created?: Date;
  extra?: object;
};
let seq = 0;
const seedCase = ({ patient, status, created, extra }: Seed) =>
  db.tourismCase.create({
    data: {
      id: randomUUID(),
      reference: `${run}-${++seq}`,
      patientUserId: patient,
      status: status ?? "SUBMITTED",
      treatmentInterest: "Secret treatment",
      createdAt: created ?? ago(3),
      ...extra,
    },
  });
const event = (
  caseId: string,
  type: string,
  data: object,
  createdAt: Date,
  actorUserId: string | null = null,
) =>
  db.tourismCaseEvent.create({
    data: {
      id: randomUUID(),
      caseId,
      type,
      data,
      createdAt,
      actorUserId,
      visibility: "STAFF",
    } as never,
  });

describe("the report", () => {
  it("is for Super Admins, and for the periods it knows", async () => {
    for (const who of [coordinator, "nobody"]) {
      await expect(getTourismReport(db, who, 7, NOW)).rejects.toMatchObject({
        code: "FORBIDDEN",
        status: 403,
      });
      await expect(getTourismReadiness(db, who, NOW)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
    await expect(getTourismReport(db, admin, 8, NOW)).rejects.toMatchObject({
      status: 400,
    });
  });

  it("is all zeros and no rates without data", async () => {
    const r = await getTourismReport(db, admin, 7, NOW);
    expect(r).toMatchObject({
      from: "2001-06-09",
      to: "2001-06-15",
      now: { open: 0, medianAgeDays: null, oldestAgeDays: null },
      cases: { created: 0, toTriage: { medianHours: null, n: 0, of: 0 } },
      providers: { sent: 0, noAnswer: { count: 0, of: 0, pct: null } },
      fee: { collectedPaise: 0, keptPerClosedTripPaise: null },
      attention: { total: 0, rows: [] },
    });
  });

  it("counts cases, times and what needs attention", async () => {
    const patient = await mkUser("patient");
    // Reviewed after 1 to 5 hours: the middle is 3.
    for (const n of [1, 2, 3, 4, 5]) {
      const c = await seedCase({
        patient,
        status: "TRIAGE",
        extra: { coordinatorUserId: coordinator },
      });
      const to = (status: string, at: Date) =>
        event(c.id, "status_changed", { from: "SUBMITTED", to: status }, at);
      await to("TRIAGE", ago(3, n));
      // Only the first time counts.
      await to("TRIAGE", ago(1));
      await event(
        c.id,
        "coordinator_assigned",
        { coordinatorUserId: n > 4 ? null : coordinator },
        ago(3, n * 2),
      );
    }
    const old = await seedCase({ patient, created: ago(30) });
    const late = await seedCase({
      patient,
      status: "CONFIRMED",
      created: ago(20),
      // Not a coordinator any more.
      extra: {
        coordinatorUserId: patient,
        urgent: true,
        nextActionDue: new Date("2001-06-14"),
      },
    });
    await event(late.id, "note", {}, ago(2));
    const today = await seedCase({
      patient,
      created: ago(20),
      extra: {
        coordinatorUserId: coordinator,
        nextActionDue: new Date("2001-06-15"),
      },
    });
    await event(today.id, "note", {}, ago(13));
    await seedCase({
      patient,
      status: "PAUSED",
      created: ago(40),
      extra: {
        coordinatorUserId: coordinator,
        nextActionDue: new Date("2001-05-01"),
      },
    });
    for (const by of [patient, patient, admin]) {
      const c = await seedCase({
        patient,
        status: "CANCELLED",
        created: ago(60),
        extra: { closedAt: ago(1) },
      });
      await event(
        c.id,
        "status_changed",
        { from: "SUBMITTED", to: "CANCELLED" },
        ago(1),
        by,
      );
    }
    // Outside the period on both sides.
    await seedCase({
      patient,
      status: "CANCELLED",
      created: ago(60),
      extra: { closedAt: ago(8) },
    });
    await seedCase({ patient, created: ago(-1) });

    const r = await getTourismReport(db, admin, 7, NOW);
    expect(r.cases).toEqual({
      created: 5,
      closed: 0,
      cancelledByPatient: 2,
      cancelledByOthers: 1,
      toTriage: { medianHours: 3, n: 5, of: 5 },
      // Four have one: too few for a middle value.
      toCoordinator: { medianHours: null, n: 4, of: 5 },
    });
    expect(r.now).toMatchObject({
      open: 9,
      noCoordinator: 2,
      overdue: 1,
      medianAgeDays: 3,
      oldestAgeDays: 40,
    });
    expect(
      Object.fromEntries(
        r.now.byStatus.filter((s) => s.count).map((s) => [s.status, s.count]),
      ),
    ).toEqual({ TRIAGE: 5, SUBMITTED: 2, CONFIRMED: 1, PAUSED: 1 });
    expect(r.attention.total).toBe(2);
    expect(r.attention.rows).toEqual([
      expect.objectContaining({
        id: late.id,
        reasons: ["urgent", "no_coordinator", "overdue"],
        quietDays: 2,
        nextActionDue: "2001-06-14",
      }),
      expect.objectContaining({
        id: old.id,
        reasons: ["no_coordinator", "quiet"],
        ageDays: 30,
      }),
    ]);
    expect(JSON.stringify(r)).not.toMatch(/Secret/i);
  }, 30_000);

  it("times answers from doctors and partners, and does not blame them for requests taken back", async () => {
    const patient = await mkUser("patient");
    const c = await seedCase({ patient });
    const doctor = await db.doctorProfile.findFirstOrThrow({
      where: { slug: { contains: run } },
    });
    const provider = (status: string, approvedAt: Date | null, extra = {}) =>
      db.tourismProviderRequest.create({
        data: {
          id: randomUUID(),
          reference: `${run}-${++seq}`,
          caseId: c.id,
          kind: "DOCTOR",
          doctorProfileId: doctor.id,
          status,
          idempotencyKey: randomUUID(),
          approvedAt,
          ...extra,
        } as never,
      });
    // Answered after 2, 4, 6, 8 and 10 hours.
    const requests = [];
    for (const n of [1, 2, 3, 4, 5]) {
      const q = await provider(n === 1 ? "CHOSEN" : "OPTION", ago(6));
      requests.push(q);
      const type = n % 2 ? "option_sent" : "request_asked";
      await event(c.id, type, { requestId: q.id }, ago(6, n * 2));
      await event(c.id, "option_sent", { requestId: q.id }, ago(6, 30));
    }
    await provider("SENT", ago(6)); // silent
    const slow = await provider("DECLINED", ago(6));
    await event(c.id, "request_declined", { requestId: slow.id }, ago(1));
    await provider("SENT", ago(1)); // still has time
    await provider("CLOSED", ago(6), { decidedAt: ago(5) }); // taken back early
    await provider("CLOSED", ago(6), { decidedAt: ago(1) }); // had its time
    await provider("AWAITING_APPROVAL", null); // never sent
    const clinic = await db.clinic.create({
      data: { name: run, slug: run, verificationStatus: "APPROVED" },
    });
    const lab = await db.labBooking.create({
      data: {
        patientUserId: patient,
        clinicId: clinic.id,
        mode: "LAB_VISIT",
        status: "CANCELLED",
        slotStart: ago(0),
        slotEnd: ago(0, 1),
        itemsPaise: 1000,
        totalPaise: 1000,
        idempotencyKey: randomUUID(),
      },
    });
    await db.tourismBookingLink.create({
      data: {
        id: randomUUID(),
        caseId: c.id,
        requestId: requests[0]!.id,
        labBookingId: lab.id,
        createdAt: ago(1),
      },
    });

    const owner = await mkUser("partner");
    const partner = await db.tourismPartner.create({
      data: {
        id: randomUUID(),
        ownerUserId: owner,
        type: "HOTEL",
        status: "APPROVED",
        businessName: "Secret Hotel",
      },
    });
    for (const [status, progress] of [
      ["CHOSEN", "DONE"],
      ["CHOSEN", "CANNOT"],
      ["SENT", null],
    ] as const) {
      const q = await db.tourismPartnerRequest.create({
        data: {
          id: randomUUID(),
          reference: `${run}-${++seq}`,
          caseId: c.id,
          partnerId: partner.id,
          service: "HOTEL",
          status,
          progress,
          idempotencyKey: randomUUID(),
          approvedAt: ago(5),
        },
      });
      if (progress) {
        await event(c.id, "partner_quote_sent", { requestId: q.id }, ago(4));
      }
    }

    const r = await getTourismReport(db, admin, 7, NOW);
    expect(r.providers).toEqual({
      sent: 10,
      answerTime: { medianHours: 7, n: 6, of: 10 },
      // The silent one, the one after five days and the one that had its time.
      noAnswer: { count: 3, of: 8, pct: 38 },
      offered: { count: 5, of: 10, pct: 50 },
      chosen: 1,
      booked: { count: 1, of: 1, pct: null },
    });
    expect(r.bookings).toEqual({ appointments: 0, labs: 1, cancelled: 1 });
    expect(r.partners).toEqual({
      sent: 3,
      answerTime: { medianHours: null, n: 2, of: 3 },
      noAnswer: { count: 1, of: 3, pct: null },
      offered: { count: 2, of: 3, pct: null },
      chosen: 2,
      done: 1,
      cannot: 1,
    });
    expect(JSON.stringify(r)).not.toMatch(/Secret/i);
  }, 30_000);

  it("adds up the fee, and counts sharing", async () => {
    const patient = await mkUser("patient");
    const fee = async (
      caseId: string,
      paid: boolean,
      refund: { amountPaise: number; status: "PROCESSED" | "FAILED" } | null,
    ) => {
      const f = await db.tourismFee.create({
        data: {
          id: randomUUID(),
          caseId,
          patientUserId: patient,
          feePaise: 100_000,
          gstPaise: 18_000,
          gstRateBps: 1800,
          totalPaise: 118_000,
          refundNewPct: 100,
          refundPlanningPct: 50,
          refundConfirmedPct: 0,
          textVersion: "1",
          textLanguage: "en",
          agreedAt: ago(4),
          state: paid ? "PAID" : "VOID",
          paidAt: paid ? ago(3) : null,
        },
      });
      await db.payment.create({
        data: {
          provider: "sandbox",
          amountPaise: 118_000,
          purpose: "COORDINATION_FEE",
          status: paid ? "PAID" : "FAILED",
          idempotencyKey: randomUUID(),
          payerUserId: patient,
          tourismFeeId: f.id,
          ...(refund ? { refunds: { create: refund } } : {}),
        } as never,
      });
    };
    const cases = [];
    for (let i = 0; i < 5; i++) {
      cases.push(
        await seedCase({
          patient,
          status: "CLOSED",
          extra: { closedAt: ago(1) },
        }),
      );
    }
    // Agreed twice, paid the second time: one trip.
    await fee(cases[0]!.id, false, null);
    await fee(cases[0]!.id, true, null);
    await fee(cases[1]!.id, true, { amountPaise: 59_000, status: "PROCESSED" });
    await fee(cases[2]!.id, true, { amountPaise: 59_000, status: "FAILED" });
    await fee(cases[3]!.id, false, null);
    const doctor = await db.doctorProfile.findFirstOrThrow({
      where: { slug: { contains: run } },
    });
    for (const revokedAt of [null, ago(1)]) {
      await db.tourismConsentGrant.create({
        data: {
          id: randomUUID(),
          caseId: cases[0]!.id,
          patientUserId: patient,
          recipientDoctorProfileId: doctor.id,
          purpose: "opinion",
          textVersion: "1",
          textLanguage: "en",
          grantedAt: ago(2),
          expiresAt: ago(-20),
          revokedAt,
        } as never,
      });
    }
    await event(cases[0]!.id, "record_opened", {}, ago(1));

    const r = await getTourismReport(db, admin, 7, NOW);
    expect(r.fee).toEqual({
      agreedTrips: 4,
      paidTrips: 3,
      paidRate: { count: 3, of: 4, pct: null },
      collectedPaise: 354_000,
      refundedPaise: 59_000,
      refundedFees: 1,
      keptPerClosedTripPaise: 59_000,
    });
    expect(r.sharing).toEqual({ granted: 2, ended: 1, opened: 1 });
  }, 30_000);
});

describe("the readiness list", () => {
  const states = async (sweep: { at: number | null; known: boolean }) => {
    const { items } = await getTourismReadiness(
      db,
      admin,
      NOW,
      async () => sweep,
    );
    return Object.fromEntries(items.map((i) => [i.key, i]));
  };

  it("follows the settings and the environment, and shows no secret", async () => {
    for (const k of [
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RESEND_API_KEY",
      "PUSH_PROVIDER",
      "INVOICE_SELLER_NAME",
      "INVOICE_SELLER_GSTIN",
    ]) {
      vi.stubEnv(k, "");
    }
    let r = await states({ at: null, known: false });
    expect(r.coordinator!.state).toBe("ready");
    expect(r.cities!.state).toBe("optional");
    expect(r.limit!.state).toBe("optional");
    expect(r.fee!.state).toBe("optional");
    expect(r.payments).toMatchObject({ state: "attention" });
    expect(r.gstin!.state).toBe("optional");
    expect(r.storage!.state).toBe("attention");
    expect(r.email!.state).toBe("attention");
    expect(r.push!.state).toBe("ready");
    expect(r.sweep!.state).toBe("attention");

    for (const [k, v] of Object.entries({
      "tourism.pilot_cities": OPEN_CITY,
      "tourism.max_open_cases": "20",
      "tourism.fee_amount": "1000",
      "tourism.fee_gst_rate": "18",
      "tourism.fee_gst_included": "false",
      "tourism.fee_refund_new": "100",
      "tourism.fee_refund_planning": "50",
      "tourism.fee_refund_confirmed": "0",
    })) {
      h.settings.set(k, v);
    }
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_live_secret1");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "secret2");
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "secret3");
    vi.stubEnv("RESEND_API_KEY", "secret4");
    vi.stubEnv("EMAIL_FROM", "care@secret.example");
    vi.stubEnv("STORAGE_PROVIDER", "s3");
    vi.stubEnv("S3_BUCKET", "secret-bucket");
    vi.stubEnv("S3_ACCESS_KEY_ID", "secret5");
    vi.stubEnv("S3_SECRET_ACCESS_KEY", "secret6");
    vi.stubEnv("PUSH_PROVIDER", "console");
    r = await states({ at: NOW.getTime() - 4 * 60_000, known: true });
    expect(
      Object.fromEntries(Object.entries(r).map(([k, i]) => [k, i.state])),
    ).toMatchObject({
      cities: "ready",
      limit: "ready",
      fee: "ready",
      payments: "ready",
      seller: "attention",
      gstin: "attention",
      storage: "ready",
      email: "ready",
      push: "attention",
      sweep: "ready",
    });
    expect(JSON.stringify(r)).not.toMatch(/secret|rzp_/i);

    h.settings.set("payments.invoice_seller_name", "Example Pvt Ltd");
    h.settings.set("payments.invoice_seller_gstin", "33ABCDE1234F1Z5");
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_1");
    r = await states({ at: NOW.getTime() - 5 * 3_600_000, known: true });
    expect(r.seller!.state).toBe("ready");
    expect(r.gstin!.state).toBe("ready");
    expect(r.payments!.state).toBe("attention");
    expect(r.sweep!.state).toBe("attention");
  });
});
