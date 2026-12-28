import { randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  prisma as real,
  type Prisma,
  type PrismaClient,
} from "@docbook/database";
import {
  assignTourismCoordinator,
  changeTourismCaseStatus,
  sendTourismNotes,
  submitTourismPartner,
  TOURISM_SWEEP_MAX,
} from ".";
import type { PushMessage } from "../notifications/push-provider";
import { updateNotificationPrefs } from "../engagement/inbox";
import { istDateString, istDayRange } from "../engagement/dates";
import { runEngagementSweep } from "../engagement/sweep";
import { processErasureRequest } from "../privacy/service";
import { TOURISM_CONSENT_TEXT_VERSION } from "./consent-text";
import {
  grantTourismConsent,
  revokeTourismConsent,
  tourismConsentEnd,
} from "./consents";

/* The medical tourism step of the sweep, on the real database. Everything made
 * here carries this prefix and is removed. */
const tourismSwitch = vi.hoisted(() => ({ value: "true" }));
vi.mock("../settings/service", async (original) => {
  const module = await original<typeof import("../settings/service")>();
  return {
    ...module,
    getSystemSetting: async (
      ...args: Parameters<typeof module.getSystemSetting>
    ) =>
      args[1] === "tourism.enabled"
        ? { value: tourismSwitch.value, source: "database" as const }
        : module.getSystemSetting(...args),
  };
});

const pushed = vi.hoisted(() => [] as unknown[]) as PushMessage[];
vi.mock("../notifications/push-provider", async (original) => ({
  ...(await original<typeof import("../notifications/push-provider")>()),
  getPushProvider: () => ({
    name: "test",
    send: async (messages: PushMessage[]) => {
      pushed.push(...messages);
      return messages.map(() => ({ ok: true }));
    },
  }),
}));

const run = `tn${Date.now().toString(36)}`;
/** Words and names that must never be in a notice. */
const SECRET = "Qwzliver";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Noon in India today. */
const NOON = new Date(istDayRange(istDateString()).start.getTime() + 12 * HOUR);
const ago = (ms: number, now = NOON) => new Date(now.getTime() - ms);
const day = (days: number) =>
  new Date(`${istDateString(NOON, days)}T00:00:00.000Z`);

const userIds: string[] = [];

/**
 * The sweep reads every case there is. Other test files work beside this one,
 * so it gets a client that only finds the cases made here.
 */
let brokenCase = "";
const db = real.$extends({
  query: {
    tourismCase: {
      findMany: ({ args, query }) =>
        query({
          ...args,
          where: {
            AND: [args.where ?? {}, { patientUserId: { in: userIds } }],
          },
        }),
      findUnique: ({ args, query }) => {
        if (args.where.id === brokenCase) throw new Error("broken");
        return query(args);
      },
    },
    tourismProviderRequest: {
      findMany: ({ args, query }) =>
        query({
          ...args,
          where: {
            AND: [
              args.where ?? {},
              { case: { patientUserId: { in: userIds } } },
            ],
          },
        }),
    },
    tourismPartnerRequest: {
      findMany: ({ args, query }) =>
        query({
          ...args,
          where: {
            AND: [
              args.where ?? {},
              { case: { patientUserId: { in: userIds } } },
            ],
          },
        }),
    },
  },
}) as unknown as PrismaClient;

async function mkUser(label: string, extra: object = {}) {
  const id = `${randomUUID().slice(0, 8)}_${run}_${label}`;
  await real.user.create({
    data: {
      id,
      name: `${run} ${label}`,
      email: `${id}@example.com`.toLowerCase(),
      ...extra,
    },
  });
  userIds.push(id);
  return id;
}

let coordinator = "";
let doctor = { user: "", id: "" };
let partner = { user: "", id: "" };

async function mkCase(
  data: Partial<Prisma.TourismCaseUncheckedCreateInput> = {},
) {
  const patient = await mkUser("patient");
  return real.tourismCase.create({
    data: {
      reference: `MT-${randomUUID().slice(0, 10)}`,
      patientUserId: patient,
      coordinatorUserId: coordinator,
      status: "PROVIDER_MATCHING",
      treatmentInterest: `${SECRET} transplant`,
      ...data,
    } as Prisma.TourismCaseUncheckedCreateInput,
  });
}
async function mkHelper(caseId: string, extra: object = {}) {
  const userId = await mkUser("helper");
  await real.tourismCaseMember.create({
    data: {
      caseId,
      userId,
      role: "COMPANION",
      state: "ACCEPTED",
      acceptedAt: ago(9 * DAY),
      ...extra,
    },
  });
  return userId;
}
const mkRequest = (
  caseId: string,
  status: "AWAITING_APPROVAL" | "SENT" | "QUESTION",
  age: number,
) =>
  real.tourismProviderRequest.create({
    data: {
      caseId,
      kind: "DOCTOR",
      doctorProfileId: doctor.id,
      status,
      treatment: SECRET,
      idempotencyKey: randomUUID(),
      reference: `TR-${randomUUID().slice(0, 10)}`,
      ...(status === "AWAITING_APPROVAL"
        ? {}
        : {
            approvedAt: ago(age),
            visibleUntil: new Date(NOON.getTime() + 30 * DAY),
          }),
      updatedAt: ago(age),
    } as Prisma.TourismProviderRequestUncheckedCreateInput,
  });
const mkPartnerRequest = (
  caseId: string,
  age: number,
  partnerId = partner.id,
) =>
  real.tourismPartnerRequest.create({
    data: {
      caseId,
      partnerId,
      service: "HOTEL",
      status: "SENT",
      city: "Chennai",
      idempotencyKey: randomUUID(),
      reference: `TP-${randomUUID().slice(0, 10)}`,
      approvedAt: ago(age),
      visibleUntil: new Date(NOON.getTime() + 30 * DAY),
      updatedAt: ago(age),
    },
  });
async function mkBooking(
  c: { id: string; patientUserId: string },
  startsAt: Date,
) {
  const a = await real.appointment.create({
    data: {
      patientUserId: c.patientUserId,
      doctorProfileId: doctor.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + HOUR / 2),
      status: "CONFIRMED",
      idempotencyKey: randomUUID(),
    },
  });
  await real.tourismBookingLink.create({
    data: { caseId: c.id, appointmentId: a.id },
  });
  return a;
}
const mkEdit = (caseId: string, actorUserId: string, at: Date) =>
  real.tourismCaseEvent.create({
    data: {
      caseId,
      actorUserId,
      type: "itinerary_changed",
      data: { itemId: "x" },
      createdAt: at,
    },
  });

const inbox = async (userId: string) =>
  (
    await real.inAppNotification.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    })
  ).map((n) => n.title);
const sweep = (now = NOON) => sendTourismNotes(db, now);
const cancelAll = () =>
  real.tourismCase.updateMany({
    where: { patientUserId: { in: userIds } },
    data: { status: "CANCELLED" },
  });

beforeAll(async () => {
  coordinator = await mkUser("coordinator", {
    roles: { create: { role: "TOURISM_COORDINATOR" } },
  });
  const user = await mkUser("doctor");
  doctor = {
    user,
    id: (
      await real.doctorProfile.create({
        data: {
          userId: user,
          slug: user,
          verificationStatus: "APPROVED",
          displayName: `Dr ${run}`,
        },
      })
    ).id,
  };
  const owner = await mkUser("partner", {
    roles: { create: { role: "TOURISM_PARTNER" } },
  });
  partner = {
    user: owner,
    id: (
      await real.tourismPartner.create({
        data: {
          ownerUserId: owner,
          type: "HOTEL",
          status: "APPROVED",
          businessName: `${run} Rooms`,
        },
      })
    ).id,
  };
});

beforeEach(async () => {
  tourismSwitch.value = "true";
  brokenCase = "";
  // Each test starts with no open case of an earlier one.
  await cancelAll();
  const mine = { userId: { in: userIds } };
  await real.inAppNotification.deleteMany({ where: mine });
  await real.patientMoment.deleteMany({ where: mine });
});

afterAll(async () => {
  const mine = { in: userIds };
  const ids = (
    await Promise.all([
      real.tourismCase.findMany({
        where: { patientUserId: mine },
        select: { id: true },
      }),
      real.tourismPartner.findMany({
        where: { ownerUserId: mine },
        select: { id: true },
      }),
      real.privacyRequest.findMany({
        where: { userId: mine },
        select: { id: true },
      }),
    ])
  ).flatMap((rows) => rows.map((r) => r.id));
  await real.auditLog.deleteMany({
    where: { OR: [{ entityId: { in: ids } }, { actorId: mine }] },
  });
  await real.privacyRequest.deleteMany({ where: { userId: mine } });
  await real.patientMoment.deleteMany({ where: { userId: mine } });
  await real.appointment.deleteMany({ where: { patientUserId: mine } });
  await real.inAppNotification.deleteMany({
    where: { title: "A travel partner application is waiting" },
  });
  await real.user.deleteMany({ where: { id: mine } });
  await real.$disconnect();
});

describe("the tourism step of the sweep", () => {
  it("reminds the patient once per wait, and not while it is fresh or stale", async () => {
    const c = await mkCase();
    await mkRequest(c.id, "AWAITING_APPROVAL", 25 * HOUR);
    const asked = await mkRequest(c.id, "QUESTION", 30 * HOUR);
    await mkRequest(c.id, "QUESTION", 2 * HOUR);
    await mkRequest(c.id, "AWAITING_APPROVAL", 15 * DAY);
    expect(await sweep()).toEqual({ tourismNotes: 1, tourismNoteFailures: 0 });
    expect(await inbox(c.patientUserId)).toEqual([
      "Something still needs your answer",
    ]);
    // A retry, and a later run.
    expect((await sweep()).tourismNotes).toBe(0);
    // Answered, and asked again: a new wait.
    await real.tourismProviderRequest.update({
      where: { id: asked.id },
      data: { updatedAt: ago(-HOUR) },
    });
    await sweep(ago(-2 * DAY));
    expect(await inbox(c.patientUserId)).toHaveLength(2);
  });

  it("sends each notice once when many workers run together", async () => {
    const c = await mkCase({
      status: "CONFIRMED",
      travelFrom: day(2),
      travelTo: day(9),
      nextActionDue: day(0),
    });
    const helper = await mkHelper(c.id);
    await mkRequest(c.id, "AWAITING_APPROVAL", 2 * DAY);
    await mkRequest(c.id, "SENT", 5 * DAY);
    await mkPartnerRequest(c.id, 3 * DAY);
    await mkEdit(c.id, coordinator, ago(HOUR));
    const runs = await Promise.all(Array.from({ length: 6 }, () => sweep()));
    expect(runs.every((r) => r.tourismNoteFailures === 0)).toBe(true);
    expect((await inbox(c.patientUserId)).sort()).toEqual([
      "Something still needs your answer",
      "The trip is coming up",
      "The trip plan has changed",
    ]);
    expect((await inbox(helper)).sort()).toEqual([
      "The trip is coming up",
      "The trip plan has changed",
    ]);
    expect((await inbox(coordinator)).sort()).toEqual([
      "A next step is due",
      "Still waiting for an answer",
    ]);
    const due = ["A travel request still waits for you"];
    expect(await inbox(doctor.user)).toEqual(due);
    expect(await inbox(partner.user)).toEqual(due);
    expect(runs.reduce((n, r) => n + r.tourismNotes, 0)).toBe(9);
  });

  it("groups plan edits, never tells the author, and waits for a pause", async () => {
    const c = await mkCase();
    for (let i = 0; i < 5; i++)
      await mkEdit(c.id, coordinator, ago((12 - i) * 60_000));
    await sweep();
    expect(await inbox(c.patientUserId)).toEqual([]);
    await sweep(ago(-5 * 60_000));
    expect(await inbox(c.patientUserId)).toEqual(["The trip plan has changed"]);
    expect(await inbox(coordinator)).toEqual([]);
    // The next edit waits for the next window of three hours.
    await mkEdit(c.id, coordinator, ago(-6 * 60_000));
    await sweep(ago(-20 * 60_000));
    expect(await inbox(c.patientUserId)).toHaveLength(1);
    await sweep(ago(-4 * HOUR));
    expect(await inbox(c.patientUserId)).toHaveLength(2);
    // The patient changes it: the coordinator hears, the patient does not.
    await mkEdit(c.id, c.patientUserId, ago(-4 * HOUR));
    await sweep(ago(-5 * HOUR));
    expect(await inbox(coordinator)).toEqual(["The trip plan has changed"]);
    expect(await inbox(c.patientUserId)).toHaveLength(2);
  });

  it("tells the coordinator when a linked booking changes, also back again", async () => {
    const c = await mkCase();
    const startsAt = new Date(NOON.getTime() + 5 * DAY);
    const a = await mkBooking(c, startsAt);
    const set = (data: Prisma.AppointmentUpdateInput) =>
      real.appointment.update({ where: { id: a.id }, data });
    const night = ago(11 * HOUR);
    // The first look is only noted, at night too.
    await sweep(night);
    expect(await inbox(coordinator)).toEqual([]);
    // Checked in is a step of the same visit.
    await set({ status: "CHECKED_IN" });
    await sweep();
    expect(await inbox(coordinator)).toEqual([]);
    await set({ status: "CANCELLED" });
    await sweep(night);
    expect(await inbox(coordinator)).toEqual([]);
    await Promise.all([sweep(), sweep(), sweep(), sweep()]);
    expect(await inbox(coordinator)).toEqual(["A booking has changed"]);
    await set({ status: "CONFIRMED" });
    await sweep();
    expect(await inbox(coordinator)).toHaveLength(2);
    // The patient gets the normal notices of a booking, not this one.
    expect(await inbox(c.patientUserId)).toEqual([]);
  });

  it("tells of the day ahead once, and helpers also of a booking", async () => {
    const c = await mkCase();
    const helper = await mkHelper(c.id);
    const startsAt = new Date(NOON.getTime() + 20 * HOUR);
    await mkBooking(c, startsAt);
    await sweep();
    expect(await inbox(c.patientUserId)).toEqual([]);
    expect(await inbox(helper)).toEqual(["Coming up in the trip plan"]);
    await real.tourismItineraryItem.create({
      data: {
        caseId: c.id,
        type: "STAY",
        title: `${SECRET} rooms`,
        startsAt,
        startZone: "Asia/Kolkata",
        idempotencyKey: randomUUID(),
      },
    });
    await sweep();
    await sweep(ago(-HOUR));
    expect(await inbox(c.patientUserId)).toEqual([
      "Coming up in the trip plan",
    ]);
    expect(await inbox(helper)).toHaveLength(1);
  });

  it("checks in once after the trip", async () => {
    const c = await mkCase({
      status: "IN_PROGRESS",
      travelFrom: day(-9),
      travelTo: day(-1),
    });
    const helper = await mkHelper(c.id);
    await sweep();
    expect(await inbox(c.patientUserId)).toEqual([]);
    await sweep(ago(-DAY));
    await sweep(ago(-3 * DAY));
    expect(await inbox(c.patientUserId)).toEqual(["How did the trip go?"]);
    expect(await inbox(helper)).toEqual([]);
  });

  it("does nothing with the switch off, at night, or for a paused or ended case", async () => {
    const c = await mkCase({ status: "CONFIRMED", travelFrom: day(1) });
    await mkRequest(c.id, "SENT", 3 * DAY);
    const nothing = { tourismNotes: 0, tourismNoteFailures: 0 };
    tourismSwitch.value = "false";
    expect(await sweep()).toEqual(nothing);
    tourismSwitch.value = "true";
    expect(await sweep(ago(9 * HOUR))).toEqual(nothing);
    for (const status of ["PAUSED", "CLOSED", "CANCELLED"] as const) {
      await real.tourismCase.update({ where: { id: c.id }, data: { status } });
      expect(await sweep()).toEqual(nothing);
    }
    expect(
      await real.patientMoment.count({ where: { userId: { in: userIds } } }),
    ).toBe(0);
  });

  it("asks again who may know: removed, suspended, replaced and erased people hear nothing", async () => {
    const c = await mkCase({ status: "CONFIRMED", travelFrom: day(1) });
    const helper = await mkHelper(c.id);
    const gone = await mkHelper(c.id, { state: "REMOVED" });
    await mkPartnerRequest(c.id, 3 * DAY);
    await mkRequest(c.id, "SENT", 5 * DAY);
    // Taken away after the sweep has read the case, before it sends.
    let first = true;
    const racing = (db as unknown as typeof real).$extends({
      query: {
        patientMoment: {
          findMany: async ({ args, query }) => {
            const rows = await query(args);
            if (first) {
              first = false;
              await real.tourismCaseMember.updateMany({
                where: { userId: helper },
                data: { state: "REMOVED" },
              });
              await real.userRole.deleteMany({
                where: { userId: coordinator },
              });
              await real.tourismPartner.update({
                where: { id: partner.id },
                data: { status: "SUSPENDED" },
              });
              await real.doctorProfile.update({
                where: { id: doctor.id },
                data: { verificationStatus: "SUSPENDED" },
              });
            }
            return rows;
          },
        },
      },
    }) as unknown as PrismaClient;
    try {
      await sendTourismNotes(racing, NOON);
      expect(first).toBe(false);
      for (const id of [helper, gone, coordinator, partner.user, doctor.user])
        expect(await inbox(id)).toEqual([]);
      expect(await inbox(c.patientUserId)).toEqual(["The trip is coming up"]);

      // An erased patient: the case ends and the notes about it go.
      const { id } = await real.privacyRequest.create({
        data: { userId: c.patientUserId, type: "ERASURE" },
      });
      await processErasureRequest(real, id);
      expect(
        await real.patientMoment.count({ where: { userId: c.patientUserId } }),
      ).toBe(0);
      await sweep(ago(-DAY));
      // Their inbox was emptied, and nothing new is put in.
      expect(await inbox(c.patientUserId)).toEqual([]);
    } finally {
      await real.userRole.create({
        data: { userId: coordinator, role: "TOURISM_COORDINATOR" },
      });
      await real.tourismPartner.update({
        where: { id: partner.id },
        data: { status: "APPROVED" },
      });
      await real.doctorProfile.update({
        where: { id: doctor.id },
        data: { verificationStatus: "APPROVED" },
      });
    }
  });

  it("goes on when one case fails", async () => {
    const [bad, good] = [
      await mkCase({ status: "CONFIRMED", travelFrom: day(1) }),
      await mkCase({ status: "CONFIRMED", travelFrom: day(1) }),
    ];
    brokenCase = bad.id;
    expect(await sweep()).toEqual({ tourismNotes: 1, tourismNoteFailures: 1 });
    expect(await inbox(good.patientUserId)).toEqual(["The trip is coming up"]);
    // The failed one was not marked as sent.
    brokenCase = "";
    await sweep();
    expect(await inbox(bad.patientUserId)).toEqual(["The trip is coming up"]);
  });

  it("stops at the limit of a run and sends the rest in the next", async () => {
    const c = await mkCase({ status: "CONFIRMED", travelFrom: day(1) });
    const extra = Array.from({ length: TOURISM_SWEEP_MAX + 4 }, (_, i) => ({
      id: `${run}_many_${i}`,
      name: "x",
      email: `${run}_many_${i}@example.com`,
    }));
    await real.user.createMany({ data: extra });
    const ids = extra.map((u) => u.id);
    userIds.push(...ids);
    await real.tourismCaseMember.createMany({
      data: ids.map((userId) => ({
        caseId: c.id,
        userId,
        role: "COMPANION" as const,
        state: "ACCEPTED" as const,
      })),
    });
    expect((await sweep()).tourismNotes).toBe(TOURISM_SWEEP_MAX);
    expect((await sweep()).tourismNotes).toBe(5);
    expect((await sweep()).tourismNotes).toBe(0);
    // Over 300 real notices: slower than the default limit on a busy machine.
  }, 30_000);

  it("is a step of the engagement sweep", async () => {
    tourismSwitch.value = "false";
    const off = {
      tourismCase: {},
    } as unknown as PrismaClient;
    // Every other step fails on this client; this one is off and says so.
    expect(await runEngagementSweep(off, NOON)).toMatchObject({
      tourismNotes: 0,
      tourismNoteFailures: 0,
    });
  });
});

describe("notices at the moment of a change", () => {
  const titles = async (...ids: string[]) => Promise.all(ids.map(inbox));
  const ENDED = /^Request MT-\S+ has ended$/;

  it("tells everybody but the actor that a case ended", async () => {
    const c = await mkCase();
    const helper = await mkHelper(c.id);
    await mkPartnerRequest(c.id, HOUR);
    await changeTourismCaseStatus(
      db,
      c.patientUserId,
      c.id,
      { to: "CANCELLED", closureReason: `${SECRET} got better` },
      NOON,
    );
    const [patient, help, staff, business] = await titles(
      c.patientUserId,
      helper,
      coordinator,
      partner.user,
    );
    expect(patient).toEqual([]);
    expect(help).toEqual([expect.stringMatching(ENDED)]);
    expect(staff).toEqual([expect.stringMatching(ENDED)]);
    expect(business).toEqual(["A travel request has changed"]);

    const next = await mkCase();
    await changeTourismCaseStatus(db, coordinator, next.id, {
      to: "CANCELLED",
    });
    expect(await inbox(next.patientUserId)).toEqual([
      expect.stringMatching(ENDED),
    ]);
  });

  it("tells the coordinator that sharing changed, once per change and not while off", async () => {
    const c = await mkCase();
    const record = await real.healthRecord.create({
      data: {
        ownerUserId: c.patientUserId,
        title: SECRET,
        kind: "other",
        recordDate: day(-3),
        objectKey: `${run}/none`,
        contentType: "application/pdf",
        sizeBytes: 1,
      },
    });
    const grant = () =>
      grantTourismConsent(db, c.patientUserId, c.id, {
        recipientDoctorProfileId: doctor.id,
        recipientClinicId: null,
        purpose: "treatment_options",
        recordIds: [record.id],
        expiresAt: tourismConsentEnd(istDateString(new Date(), 10)),
        textVersion: TOURISM_CONSENT_TEXT_VERSION,
        textLanguage: "en",
      });
    const { id } = await grant();
    await revokeTourismConsent(db, c.patientUserId, id);
    await revokeTourismConsent(db, c.patientUserId, id);
    expect(await inbox(coordinator)).toEqual([
      "Sharing has changed",
      "Sharing has changed",
    ]);
    const again = await grant();
    tourismSwitch.value = "false";
    await revokeTourismConsent(db, c.patientUserId, again.id);
    expect(await inbox(coordinator)).toHaveLength(3);
  });

  it("tells Super Admins of an application, but not the applicant", async () => {
    const admin = await mkUser("admin", {
      roles: { create: { role: "SUPER_ADMIN" } },
    });
    const user = await mkUser("applicant");
    await real.tourismPartner.create({
      data: {
        ownerUserId: user,
        type: "HOTEL",
        businessName: `${run} New`,
        documents: {
          create: {
            kind: "licence",
            fileName: "a.pdf",
            contentType: "application/pdf",
            sizeBytes: 1,
            objectKey: `${run}/doc`,
          },
        },
      },
    });
    await submitTourismPartner(db, user);
    expect(await inbox(admin)).toEqual([
      "A travel partner application is waiting",
    ]);
    expect(await inbox(user)).toEqual([]);
  });
});

describe("push", () => {
  it("follows the notice to the phone with generic words, unless the user said no", async () => {
    const c = await mkCase({ coordinatorUserId: null });
    const admin = await mkUser("admin2", {
      roles: { create: { role: "SUPER_ADMIN" } },
    });
    await real.userDevice.createMany({
      data: [c.patientUserId, coordinator].map((userId) => ({
        userId,
        token: `ExponentPushToken[${userId}]`,
        platform: "android",
      })),
    });
    await updateNotificationPrefs(real, coordinator, { push: false });
    pushed.length = 0;
    await assignTourismCoordinator(db, admin, c.id, coordinator);
    expect(await inbox(coordinator)).toEqual(["A case was assigned to you"]);
    expect(pushed).toEqual([
      expect.objectContaining({
        to: `ExponentPushToken[${c.patientUserId}]`,
        title: "You have a coordinator",
        body: `A coordinator now looks after your request ${c.reference}.`,
        data: { type: "system", href: `/patient/medical-tourism/${c.id}` },
      }),
    ]);

    // Quiet hours hold back the push, not the inbox item.
    await updateNotificationPrefs(real, c.patientUserId, {
      push: true,
      quietStartMin: 11 * 60,
      quietEndMin: 13 * 60,
    });
    await mkEdit(c.id, coordinator, ago(HOUR));
    pushed.length = 0;
    await sweep();
    expect(await inbox(c.patientUserId)).toHaveLength(2);
    expect(pushed).toEqual([]);
  });
});
