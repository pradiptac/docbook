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
import { prisma as db } from "@docbook/database";
import {
  answerTourismInvite,
  answerTourismQuestion,
  answerTourismRequestApproval,
  askTourismPatient,
  assignTourismCoordinator,
  changeTourismCaseStatus,
  createTourismCase,
  createTourismRequest,
  decideTourismOption,
  declineTourismRequest,
  getTourismBookingChoices,
  getTourismCase,
  hasTourismRequests,
  inviteTourismMember,
  linkTourismBooking,
  listTourismBookings,
  listTourismRequests,
  listTourismRequestsForProvider,
  searchTourismProviders,
  sendTourismOption,
  takeBackTourismRequest,
  TOURISM_MAX_OPEN_REQUESTS,
  TOURISM_REQUEST_TEXT_VERSION,
  unlinkTourismBooking,
  withdrawTourismOption,
  withdrawTourismRequest,
  type TourismOptionInput,
  type TourismProviderArea,
  type TourismProviderKind,
  type TourismRequestInput,
  type TourismStatus,
} from ".";
import { AuthorizationError } from "../authz/permissions";
import { dateOnly, istDateString } from "../engagement/dates";
import { patientsOf } from "../engagement/quit-care";
import {
  processErasureRequest,
  processExportRequest,
  requestDataErasure,
  requestDataExport,
} from "../privacy/service";

/* This file's own switch: other files turn the real setting off for a moment. */
const state = vi.hoisted(() => ({ on: true }));
vi.mock("./config", async (original) => ({
  ...(await original<object>()),
  getTourismConfig: async () => ({ enabled: state.on }),
  assertTourismOn: async () => {
    if (!state.on) throw new AuthorizationError("NOT_FOUND", "Not found.", 404);
  },
}));

/* Requests to providers on the real database. Everything made here carries this
 * prefix and is removed. */
const run = `tr${Date.now().toString(36)}`;
/** Words that must never reach the timeline, the audit log or a notice. */
const SECRET = "Qwzliver";
const DAY = 86_400_000;
const inDays = (d: number) => new Date(Date.now() + d * DAY);

const userIds: string[] = [];
const clinicIds: string[] = [];

type Doctor = { id: string; profileId: string };
let patient = "";
let admin = "";
let coordinator = "";
let otherCoordinator = "";
let helper = "";
let owner = "";
let deskStaff = "";
let billingStaff = "";
let labOwner = "";
let doctor: Doctor;
let other: Doctor;
let clinicId = "";
let branchId = "";
let labId = "";
const phone = `+91${6_000_000_000 + Math.floor(Math.random() * 3_000_000_000)}`;

async function mkUser(label: string, extra: object = {}) {
  const id = `${randomUUID().slice(0, 8)}_${run}_${label}`;
  await db.user.create({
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

async function mkDoctor(label: string): Promise<Doctor> {
  const id = await mkUser(label);
  const profile = await db.doctorProfile.create({
    data: {
      userId: id,
      slug: id,
      verificationStatus: "APPROVED",
      displayName: `Dr ${run} ${label}`,
      locations: {
        create: {
          name: "Rooms",
          addressLine1: "1 Test Road",
          city: "Chennai",
          state: "Tamil Nadu",
          pinCode: "600001",
        },
      },
    },
  });
  return { id, profileId: profile.id };
}

async function mkClinic(label: string, isLab: boolean, members: object[]) {
  const clinic = await db.clinic.create({
    data: {
      name: `${run} ${label}`,
      slug: `${run}-${label.toLowerCase()}`,
      verificationStatus: "APPROVED",
      isLab,
      memberships: { create: members as never },
      branches: {
        create: {
          name: "Main",
          slug: "main",
          addressLine1: "1 Test Road",
          city: "Chennai",
          state: "Tamil Nadu",
          pinCode: "600001",
        },
      },
    },
    include: { branches: true },
  });
  clinicIds.push(clinic.id);
  return clinic;
}

async function mkCase(
  status: TourismStatus = "PROVIDER_MATCHING",
  patientUserId = patient,
) {
  await db.tourismCase.updateMany({
    where: { patientUserId, status: { notIn: ["CLOSED", "CANCELLED"] } },
    data: { status: "CANCELLED", closedAt: new Date() },
  });
  const c = await createTourismCase(db, patientUserId, {
    treatmentInterest: `${SECRET} transplant`,
    destinationCity: "Chennai",
    summary: `${SECRET} since spring`,
    travelFrom: istDateString(new Date(), 30),
    travelTo: istDateString(new Date(), 60),
    preferredLanguage: "ta",
    contactPhone: "+971501234567",
  });
  await assignTourismCoordinator(db, admin, c.id, coordinator);
  await db.tourismCase.update({ where: { id: c.id }, data: { status } });
  return c;
}

const setSwitch = async (value: "true" | "false") => {
  state.on = value === "true";
};

const providerOf = (kind: TourismProviderKind) =>
  ({ DOCTOR: doctor.profileId, CLINIC: clinicId, LAB: labId })[kind];
const input = (
  kind: TourismProviderKind,
  extra: Partial<TourismRequestInput> = {},
): TourismRequestInput => ({
  kind,
  providerId: providerOf(kind),
  treatment: `${SECRET} transplant`,
  message: `${SECRET} asks about July`,
  idempotencyKey: randomUUID(),
  ...extra,
});
const yes = () => ({
  send: true as const,
  textVersion: TOURISM_REQUEST_TEXT_VERSION,
  textLanguage: "en",
});
const offer = (
  extra: Partial<TourismOptionInput & { replaces: string | null }> = {},
) => ({
  service: `${SECRET} transplant and stay`,
  minPaise: 50_000_00,
  maxPaise: 80_000_00,
  included: `${SECRET} tests`,
  earliestDate: istDateString(new Date(), 5),
  stayDays: 7,
  validUntil: istDateString(new Date(), 20),
  replaces: null,
  ...extra,
});

/** Written, sent, and with an estimate when asked. */
async function sent(
  caseId: string,
  kind: TourismProviderKind,
  options: {
    answer?: boolean;
    choose?: boolean;
    extra?: Partial<TourismRequestInput>;
  } = {},
) {
  const { id } = await createTourismRequest(
    db,
    coordinator,
    caseId,
    input(kind, options.extra),
  );
  await answerTourismRequestApproval(db, patient, id, yes());
  const who = { DOCTOR: doctor.id, CLINIC: owner, LAB: labOwner }[kind];
  if (options.answer || options.choose)
    await sendTourismOption(db, who, id, offer());
  if (options.choose)
    await decideTourismOption(db, patient, id, {
      answer: "choose",
      optionId: await optionOf(id),
    });
  return id;
}
const optionOf = async (requestId: string) =>
  (
    await db.tourismProviderOption.findFirstOrThrow({
      where: { requestId, endedAt: null },
    })
  ).id;
const statusOf = async (id: string) =>
  (await db.tourismProviderRequest.findUniqueOrThrow({ where: { id } })).status;

const code = (work: Promise<unknown>) =>
  work.then(
    () => "ok",
    (e: { status?: number; code?: string }) =>
      e.code ? `${e.status} ${e.code}` : Promise.reject(e),
  );
const sees = async (userId: string, area: TourismProviderArea, id: string) =>
  (await listTourismRequestsForProvider(db, userId, area)).some(
    (r) => r.id === id,
  );

/** Reads and every answer: all gone, with the same not-found. */
async function expectGone(
  userId: string,
  area: TourismProviderArea,
  id: string,
) {
  const option = await db.tourismProviderOption.findFirst({
    where: { requestId: id, endedAt: null },
  });
  expect(await sees(userId, area, id)).toBe(false);
  expect(
    await Promise.all([
      code(
        sendTourismOption(
          db,
          userId,
          id,
          offer({ replaces: option?.id ?? null }),
        ),
      ),
      code(withdrawTourismOption(db, userId, id, option?.id ?? "x")),
      code(askTourismPatient(db, userId, id, "When?")),
      code(declineTourismRequest(db, userId, id)),
    ]),
  ).toEqual(Array(4).fill("404 NOT_FOUND"));
}

const mkAppointment = (extra: object = {}) =>
  db.appointment.create({
    data: {
      doctorProfileId: doctor.profileId,
      patientUserId: patient,
      startsAt: inDays(6),
      endsAt: new Date(inDays(6).getTime() + 1_800_000),
      status: "CONFIRMED",
      feelingNote: `${SECRET} visit`,
      idempotencyKey: randomUUID(),
      ...extra,
    },
  });
const mkLabBooking = (extra: object = {}) =>
  db.labBooking.create({
    data: {
      patientUserId: patient,
      clinicId: labId,
      mode: "LAB_VISIT",
      status: "BOOKED",
      slotStart: inDays(4),
      slotEnd: new Date(inDays(4).getTime() + 1_800_000),
      itemsPaise: 1000,
      totalPaise: 1000,
      notes: `${SECRET} note`,
      idempotencyKey: randomUUID(),
      ...extra,
    } as never,
  });

beforeAll(async () => {
  patient = await mkUser("patient");
  admin = await mkUser("admin", { roles: { create: { role: "SUPER_ADMIN" } } });
  coordinator = await mkUser("coordinator", {
    roles: { create: { role: "TOURISM_COORDINATOR" } },
  });
  otherCoordinator = await mkUser("coordinator2", {
    roles: { create: { role: "TOURISM_COORDINATOR" } },
  });
  helper = await mkUser("helper", { phone, phoneVerifiedAt: new Date() });
  owner = await mkUser("owner");
  deskStaff = await mkUser("desk");
  billingStaff = await mkUser("billing");
  labOwner = await mkUser("labowner");
  doctor = await mkDoctor("Rao");
  other = await mkDoctor("Sen");
  const clinic = await mkClinic("Hospital", false, [
    { userId: owner, role: "OWNER" },
    { userId: deskStaff, role: "STAFF", permissions: ["queue:manage"] },
    {
      userId: billingStaff,
      role: "STAFF",
      permissions: ["billing:read", "settings:manage", "inventory:manage"],
    },
  ]);
  clinicId = clinic.id;
  branchId = clinic.branches[0]!.id;
  // Listed clinics have a verified doctor, as for record sharing.
  await db.clinicDoctorAssociation.create({
    data: {
      clinicId,
      clinicBranchId: branchId,
      doctorProfileId: other.profileId,
      status: "ACTIVE",
      permissions: { create: { canReceiveBookings: true } },
    },
  });
  labId = (await mkClinic("Lab", true, [{ userId: labOwner, role: "OWNER" }]))
    .id;
  await db.labTest.create({
    data: {
      clinicId: labId,
      slug: `${run}-cbc`,
      name: "Blood count",
      pricePaise: 50000,
    },
  });
});

beforeEach(() => setSwitch("true"));

afterAll(async () => {
  const mine = { in: userIds };
  const cases = await db.tourismCase.findMany({
    where: { patientUserId: mine },
    select: { id: true },
  });
  const requests = await db.privacyRequest.findMany({
    where: { userId: mine },
    select: { id: true },
  });
  await db.auditLog.deleteMany({
    where: { entityId: { in: [...cases, ...requests].map((r) => r.id) } },
  });
  await db.privacyRequest.deleteMany({ where: { userId: mine } });
  await db.appointment.deleteMany({ where: { patientUserId: mine } });
  await db.labBooking.deleteMany({ where: { patientUserId: mine } });
  await db.clinic.deleteMany({ where: { id: { in: clinicIds } } });
  await db.user.deleteMany({ where: { id: mine } });
  await db.$disconnect();
});

describe("writing and sending a request", () => {
  it("reaches nobody until the patient sends exactly that text", async () => {
    const c = await mkCase();
    const { id } = await createTourismRequest(
      db,
      coordinator,
      c.id,
      input("DOCTOR", { includeDates: true }),
    );
    await expectGone(doctor.id, "doctor", id);
    expect(await hasTourismRequests(db, doctor.id, "doctor")).toBe(false);
    expect(
      await db.inAppNotification.count({ where: { userId: doctor.id } }),
    ).toBe(0);

    // Nobody but the patient, and only for the current words.
    expect(
      await code(answerTourismRequestApproval(db, coordinator, id, yes())),
    ).toBe("403 FORBIDDEN");
    expect(await code(answerTourismRequestApproval(db, admin, id, yes()))).toBe(
      "403 FORBIDDEN",
    );
    expect(
      await code(answerTourismRequestApproval(db, doctor.id, id, yes())),
    ).toBe("404 NOT_FOUND");
    expect(
      await code(
        answerTourismRequestApproval(db, patient, id, {
          ...yes(),
          textVersion: "0",
        }),
      ),
    ).toBe("409 INVALID_STATE");
    expect(
      await code(
        answerTourismRequestApproval(db, patient, id, {
          ...yes(),
          textLanguage: "xx",
        }),
      ),
    ).toBe("400 VALIDATION_ERROR");
    expect(await statusOf(id)).toBe("AWAITING_APPROVAL");

    await answerTourismRequestApproval(db, patient, id, yes());
    const [shown] = await listTourismRequestsForProvider(
      db,
      doctor.id,
      "doctor",
    );
    // The whole answer: a new field here needs the patient's consent text first.
    expect(shown).toEqual({
      id,
      kind: "DOCTOR",
      askedName: `Dr ${run} Rao`,
      status: "SENT",
      reference: expect.stringMatching(/^TR-[A-Z2-9]{10}$/),
      treatment: `${SECRET} transplant`,
      message: `${SECRET} asks about July`,
      travelFrom: istDateString(new Date(), 30),
      travelTo: istDateString(new Date(), 60),
      preferredLanguage: null,
      receivedAt: expect.any(String),
      visibleUntil: expect.any(String),
      questions: [],
      option: null,
      sharedRecords: [],
    });
    const text = JSON.stringify(shown);
    for (const hidden of [
      c.reference,
      c.id,
      patient,
      "+971501234567",
      "since spring",
      `${run} patient`,
      `${run} coordinator`,
    ]) {
      expect(text).not.toContain(hidden);
    }
    expect(await hasTourismRequests(db, doctor.id, "doctor")).toBe(true);
    const saved = await db.tourismProviderRequest.findUniqueOrThrow({
      where: { id },
    });
    expect(saved).toMatchObject({
      approvedTextVersion: TOURISM_REQUEST_TEXT_VERSION,
      approvedLanguage: "en",
    });
    expect(saved.approvedAt).not.toBeNull();
  });

  it("goes nowhere when the patient says no", async () => {
    const c = await mkCase();
    const { id } = await createTourismRequest(
      db,
      coordinator,
      c.id,
      input("DOCTOR"),
    );
    await answerTourismRequestApproval(db, patient, id, { send: false });
    expect(await statusOf(id)).toBe("REFUSED");
    await expectGone(doctor.id, "doctor", id);
    expect(
      await code(answerTourismRequestApproval(db, patient, id, yes())),
    ).toBe("409 INVALID_STATE");
  });

  it("is written by the case's own staff only, on a case that looks for care", async () => {
    const c = await mkCase();
    for (const who of [patient, doctor.id, otherCoordinator]) {
      expect(
        await code(createTourismRequest(db, who, c.id, input("DOCTOR"))),
        who,
      ).toMatch(/^(404 NOT_FOUND|403 FORBIDDEN)$/);
      expect(
        await code(searchTourismProviders(db, who, c.id, "DOCTOR", run)),
        who,
      ).toMatch(/^(404 NOT_FOUND|403 FORBIDDEN)$/);
    }
    expect(
      await code(createTourismRequest(db, admin, c.id, input("DOCTOR"))),
    ).toBe("ok");
    for (const status of [
      "SUBMITTED",
      "TRIAGE",
      "PAUSED",
      "CLOSED",
      "CANCELLED",
    ] as const) {
      const at = await mkCase(status);
      expect(
        await code(
          createTourismRequest(db, coordinator, at.id, input("DOCTOR")),
        ),
        status,
      ).toBe("409 INVALID_STATE");
    }
  });

  it("cannot be sent while the case is paused or the provider is suspended", async () => {
    const c = await mkCase();
    const { id } = await createTourismRequest(
      db,
      coordinator,
      c.id,
      input("DOCTOR"),
    );
    await db.tourismCase.update({
      where: { id: c.id },
      data: { status: "PAUSED" },
    });
    expect(
      await code(answerTourismRequestApproval(db, patient, id, yes())),
    ).toBe("409 INVALID_STATE");
    await db.tourismCase.update({
      where: { id: c.id },
      data: { status: "PROVIDER_MATCHING" },
    });
    await db.doctorProfile.update({
      where: { id: doctor.profileId },
      data: { verificationStatus: "SUSPENDED" },
    });
    expect(
      await code(answerTourismRequestApproval(db, patient, id, yes())),
    ).toBe("409 PROVIDER_UNAVAILABLE");
    expect(
      await code(
        createTourismRequest(
          db,
          coordinator,
          (await mkCase()).id,
          input("DOCTOR"),
        ),
      ),
    ).toBe("400 VALIDATION_ERROR");
    await db.doctorProfile.update({
      where: { id: doctor.profileId },
      data: { verificationStatus: "APPROVED" },
    });
  });

  it("makes one request per form and per provider, and only so many", async () => {
    const c = await mkCase();
    const one = input("DOCTOR");
    const made = await Promise.all(
      [1, 2, 3].map(() => createTourismRequest(db, coordinator, c.id, one)),
    );
    expect(new Set(made.map((m) => m.id)).size).toBe(1);
    expect(
      await code(createTourismRequest(db, coordinator, c.id, input("DOCTOR"))),
    ).toBe("409 ALREADY_ASKED");
    await db.tourismProviderRequest.createMany({
      data: Array.from({ length: TOURISM_MAX_OPEN_REQUESTS - 1 }, (_, i) => ({
        reference: `${run}-${i}`,
        caseId: c.id,
        kind: "DOCTOR" as const,
        doctorProfileId: other.profileId,
        idempotencyKey: `${i}`,
      })),
    });
    expect(
      await code(createTourismRequest(db, coordinator, c.id, input("CLINIC"))),
    ).toBe("409 LIMIT_REACHED");
  });

  it("finds verified doctors, staffed clinics and labs with tests, and never the patient", async () => {
    const c = await mkCase();
    const names = async (kind: TourismProviderKind) =>
      (await searchTourismProviders(db, coordinator, c.id, kind, run)).map(
        (p) => p.id,
      );
    expect((await names("DOCTOR")).sort()).toEqual(
      [doctor.profileId, other.profileId].sort(),
    );
    expect(await names("CLINIC")).toContain(clinicId);
    expect(await names("LAB")).toEqual([labId]);
    const own = await mkCase("PROVIDER_MATCHING", doctor.id);
    expect(
      (
        await searchTourismProviders(db, coordinator, own.id, "DOCTOR", run)
      ).map((p) => p.id),
    ).toEqual([other.profileId]);
    expect(
      await code(
        createTourismRequest(db, coordinator, own.id, input("DOCTOR")),
      ),
    ).toBe("400 VALIDATION_ERROR");
  });
});

describe("the provider side", () => {
  it("shows each provider their own request and nothing of the others", async () => {
    const c = await mkCase();
    const [d, h, l] = [
      await sent(c.id, "DOCTOR", { answer: true }),
      await sent(c.id, "CLINIC"),
      await sent(c.id, "LAB"),
    ];
    const ids = async (who: string, area: TourismProviderArea) =>
      (await listTourismRequestsForProvider(db, who, area)).map((r) => r.id);
    expect(await ids(doctor.id, "doctor")).toEqual([d]);
    expect(await ids(doctor.id, "clinic")).toEqual([]);
    expect(await ids(owner, "clinic")).toEqual([h]);
    expect(await ids(deskStaff, "clinic")).toEqual([h]);
    expect(await ids(labOwner, "clinic")).toEqual([l]);
    for (const [who, area] of [
      [billingStaff, "clinic"],
      [other.id, "doctor"],
      [coordinator, "doctor"],
      [patient, "doctor"],
      [admin, "clinic"],
    ] as const) {
      expect(await ids(who, area), who).toEqual([]);
      expect(await hasTourismRequests(db, who, area), who).toBe(false);
    }
    expect(await hasTourismRequests(db, deskStaff, "clinic")).toBe(true);
    expect(await hasTourismRequests(db, labOwner, "clinic")).toBe(true);
    await expectGone(billingStaff, "clinic", h);
    await expectGone(owner, "clinic", d);
    await expectGone(owner, "clinic", l);
    await expectGone(doctor.id, "doctor", h);
    // The doctor's price and words are nowhere in what the clinic gets.
    const clinicView = JSON.stringify(
      await listTourismRequestsForProvider(db, owner, "clinic"),
    );
    expect(clinicView).not.toContain("5000000");
    expect(clinicView).not.toContain("Rao");
    // The case itself stays shut, and nobody became their patient.
    for (const who of [doctor.id, owner, labOwner]) {
      expect(await code(getTourismCase(db, who, c.id))).toBe("404 NOT_FOUND");
      expect(await code(listTourismRequests(db, who, c.id))).toBe(
        "404 NOT_FOUND",
      );
      expect(await code(listTourismBookings(db, who, c.id))).toBe(
        "404 NOT_FOUND",
      );
      expect(
        await code(
          decideTourismOption(db, who, d, {
            answer: "choose",
            optionId: await optionOf(d),
          }),
        ),
      ).toBe("404 NOT_FOUND");
    }
    expect((await patientsOf(db, [doctor.profileId], new Date())).size).toBe(0);
  });

  it("keeps people on the case out, as they can see the other answers", async () => {
    const c = await mkCase();
    const id = await sent(c.id, "DOCTOR");
    expect(await sees(doctor.id, "doctor", id)).toBe(true);
    await db.tourismCase.update({
      where: { id: c.id },
      data: { coordinatorUserId: doctor.id },
    });
    await expectGone(doctor.id, "doctor", id);
    await db.tourismCase.update({
      where: { id: c.id },
      data: { coordinatorUserId: null },
    });
    expect(await sees(doctor.id, "doctor", id)).toBe(true);
    await db.tourismCaseMember.create({
      data: {
        caseId: c.id,
        userId: doctor.id,
        role: "COMPANION",
        state: "ACCEPTED",
      },
    });
    await expectGone(doctor.id, "doctor", id);
  });

  /** One reason at a time, each undone before the next. */
  it("ends at once for every reason on its own", async () => {
    const c = await mkCase();
    const d = await sent(c.id, "DOCTOR", { answer: true });
    const h = await sent(c.id, "CLINIC", { answer: true });
    const l = await sent(c.id, "LAB", { answer: true });
    const both = async (
      change: () => Promise<unknown>,
      undo: () => Promise<unknown>,
      gone: [string, TourismProviderArea, string][],
    ) => {
      for (const [who, area, id] of gone)
        expect(await sees(who, area, id)).toBe(true);
      await change();
      for (const [who, area, id] of gone) await expectGone(who, area, id);
      await undo();
      for (const [who, area, id] of gone)
        expect(await sees(who, area, id)).toBe(true);
    };
    const asDoctor: [string, TourismProviderArea, string] = [
      doctor.id,
      "doctor",
      d,
    ];
    const asOwner: [string, TourismProviderArea, string] = [owner, "clinic", h];
    const asDesk: [string, TourismProviderArea, string] = [
      deskStaff,
      "clinic",
      h,
    ];
    const asLab: [string, TourismProviderArea, string] = [
      labOwner,
      "clinic",
      l,
    ];
    const profile = (verificationStatus: "SUSPENDED" | "APPROVED") => () =>
      db.doctorProfile.update({
        where: { id: doctor.profileId },
        data: { verificationStatus },
      });
    await both(profile("SUSPENDED"), profile("APPROVED"), [asDoctor]);
    const clinic = (id: string, data: object) => () =>
      db.clinic.update({ where: { id }, data });
    await both(
      clinic(clinicId, { verificationStatus: "PENDING" }),
      clinic(clinicId, { verificationStatus: "APPROVED" }),
      [asOwner, asDesk],
    );
    await both(
      clinic(labId, { isLab: false }),
      clinic(labId, { isLab: true }),
      [asLab],
    );
    const desk = (permissions: string[]) => () =>
      db.clinicMembership.update({
        where: { clinicId_userId: { clinicId, userId: deskStaff } },
        data: { permissions },
      });
    await both(desk(["billing:read"]), desk(["queue:manage"]), [asDesk]);
    await both(
      () =>
        db.clinicMembership.delete({
          where: { clinicId_userId: { clinicId, userId: deskStaff } },
        }),
      () =>
        db.clinicMembership.create({
          data: {
            clinicId,
            userId: deskStaff,
            role: "STAFF",
            permissions: ["queue:manage"],
          },
        }),
      [asDesk],
    );
    const until = (visibleUntil: Date) => () =>
      db.tourismProviderRequest.update({
        where: { id: d },
        data: { visibleUntil },
      });
    await both(until(new Date(Date.now() - 1000)), until(inDays(3)), [
      asDoctor,
    ]);
    for (const status of ["CLOSED", "CANCELLED"] as const) {
      const at = (s: TourismStatus) => () =>
        db.tourismCase.update({ where: { id: c.id }, data: { status: s } });
      await both(at(status), at("PROVIDER_MATCHING"), [
        asDoctor,
        asOwner,
        asLab,
      ]);
    }
    await both(
      () => setSwitch("false"),
      () => setSwitch("true"),
      [],
    );
    await setSwitch("false");
    for (const [who, area, id] of [asDoctor, asOwner, asLab]) {
      expect(await code(listTourismRequestsForProvider(db, who, area))).toBe(
        "404 NOT_FOUND",
      );
      expect(await code(declineTourismRequest(db, who, id))).toBe(
        "404 NOT_FOUND",
      );
      expect(await hasTourismRequests(db, who, area)).toBe(false);
    }
    await setSwitch("true");
    // And for good, when the patient or staff take it back.
    await takeBackTourismRequest(db, patient, d);
    await expectGone(doctor.id, "doctor", d);
    await withdrawTourismRequest(db, coordinator, h);
    await expectGone(owner, "clinic", h);
  }, 60_000);

  it("asks, gets the patient's own answer, changes, takes back and declines", async () => {
    const c = await mkCase();
    const id = await sent(c.id, "CLINIC");
    await askTourismPatient(db, deskStaff, id, `${SECRET} since when?`);
    expect(await code(askTourismPatient(db, owner, id, "And?"))).toBe(
      "409 INVALID_STATE",
    );
    const [q] = (await listTourismRequests(db, patient, c.id))[0]!.questions;
    const answer = { questionId: q!.id, answer: `${SECRET} since May` };
    for (const who of [coordinator, admin])
      expect(await code(answerTourismQuestion(db, who, id, answer))).toBe(
        "403 FORBIDDEN",
      );
    await answerTourismQuestion(db, patient, id, answer);
    expect(await code(answerTourismQuestion(db, patient, id, answer))).toBe(
      "409 INVALID_STATE",
    );
    expect(
      (await listTourismRequestsForProvider(db, owner, "clinic"))[0],
    ).toMatchObject({
      status: "SENT",
      questions: [{ answer: `${SECRET} since May` }],
    });

    await sendTourismOption(db, owner, id, offer());
    const first = await optionOf(id);
    // A colleague's page that still shows no estimate.
    expect(await code(sendTourismOption(db, deskStaff, id, offer()))).toBe(
      "409 INVALID_STATE",
    );
    await sendTourismOption(
      db,
      deskStaff,
      id,
      offer({ replaces: first, maxPaise: 90_000_00 }),
    );
    const second = await optionOf(id);
    expect(second).not.toBe(first);
    expect(
      (await listTourismRequests(db, patient, c.id))[0]!.option,
    ).toMatchObject({ id: second, maxPaise: 90_000_00, expired: false });
    await withdrawTourismOption(db, owner, id, second);
    expect((await listTourismRequests(db, patient, c.id))[0]).toMatchObject({
      status: "SENT",
      option: null,
    });
    await declineTourismRequest(db, owner, id);
    await expectGone(owner, "clinic", id);
    expect((await listTourismRequests(db, patient, c.id))[0]!.status).toBe(
      "DECLINED",
    );
  });

  it("checks the estimate", async () => {
    const id = await sent((await mkCase()).id, "DOCTOR");
    const bad: Partial<TourismOptionInput>[] = [
      { service: " " },
      { minPaise: 0 },
      { minPaise: 100.5 },
      { minPaise: 90_000_00 },
      { maxPaise: 2_000_000_001 },
      { earliestDate: istDateString(new Date(), -1) },
      { earliestDate: "2027-02-31" },
      { validUntil: istDateString(new Date(), -1) },
      { validUntil: istDateString(new Date(), 181) },
      { stayDays: 366 },
      { note: "x".repeat(1001) },
    ];
    for (const b of bad)
      expect(
        await code(sendTourismOption(db, doctor.id, id, offer(b))),
        JSON.stringify(b),
      ).toBe("400 VALIDATION_ERROR");
    expect(await statusOf(id)).toBe("SENT");
  });
});

describe("choosing", () => {
  it("is the patient's alone, and books, confirms and moves nothing", async () => {
    const c = await mkCase("OPTIONS_READY");
    await inviteTourismMember(db, patient, c.id, {
      phone,
      role: "COMPANION",
      seesDocuments: true,
    });
    const member = await db.tourismCaseMember.findFirstOrThrow({
      where: { caseId: c.id },
    });
    await answerTourismInvite(db, helper, member.id, "accept");
    const id = await sent(c.id, "DOCTOR", { answer: true });
    const choose = { answer: "choose" as const, optionId: await optionOf(id) };
    // A helper with full access reads the same and cannot act.
    expect(
      (await listTourismRequests(db, helper, c.id)).map((r) => [
        r.id,
        r.option?.minPaise,
      ]),
    ).toEqual([[id, 50_000_00]]);
    for (const who of [helper, coordinator, admin])
      expect(await code(decideTourismOption(db, who, id, choose)), who).toBe(
        "403 FORBIDDEN",
      );
    expect(await code(takeBackTourismRequest(db, helper, id))).toBe(
      "403 FORBIDDEN",
    );
    // Without it, no hint that there are any.
    await db.tourismCaseMember.update({
      where: { id: member.id },
      data: { seesDocuments: false },
    });
    expect(await listTourismRequests(db, helper, c.id)).toEqual([]);

    await decideTourismOption(db, patient, id, choose);
    expect(await code(decideTourismOption(db, patient, id, choose))).toBe("ok");
    expect(await statusOf(id)).toBe("CHOSEN");
    expect(
      await db.appointment.count({ where: { patientUserId: patient } }),
    ).toBe(0);
    expect(
      (await db.tourismCase.findUniqueOrThrow({ where: { id: c.id } })).status,
    ).toBe("OPTIONS_READY");
    // Chosen: the provider sees that, and can no longer change it.
    expect(
      (await listTourismRequestsForProvider(db, doctor.id, "doctor"))[0]!
        .status,
    ).toBe("CHOSEN");
    expect(
      await code(withdrawTourismOption(db, doctor.id, id, choose.optionId)),
    ).toBe("409 INVALID_STATE");
    expect(
      await code(
        sendTourismOption(
          db,
          doctor.id,
          id,
          offer({ replaces: choose.optionId }),
        ),
      ),
    ).toBe("409 INVALID_STATE");
    expect(await code(withdrawTourismRequest(db, coordinator, id))).toBe(
      "409 INVALID_STATE",
    );

    // One place of care, and a lab beside it.
    const h = await sent(c.id, "CLINIC", { answer: true });
    expect(
      await code(
        decideTourismOption(db, patient, h, {
          answer: "choose",
          optionId: await optionOf(h),
        }),
      ),
    ).toBe("409 ALREADY_CHOSEN");
    expect(await statusOf(await sent(c.id, "LAB", { choose: true }))).toBe(
      "CHOSEN",
    );
    await decideTourismOption(db, patient, id, { ...choose, answer: "undo" });
    await decideTourismOption(db, patient, h, {
      answer: "choose",
      optionId: await optionOf(h),
    });
    await decideTourismOption(db, patient, id, {
      ...choose,
      answer: "decline",
    });
    expect(await statusOf(id)).toBe("NOT_CHOSEN");
    await expectGone(doctor.id, "doctor", id);
  });

  it("refuses an old, an expired and a suspended provider's estimate", async () => {
    const c = await mkCase();
    const id = await sent(c.id, "DOCTOR", { answer: true });
    const old = await optionOf(id);
    await sendTourismOption(db, doctor.id, id, offer({ replaces: old }));
    expect(
      await code(
        decideTourismOption(db, patient, id, {
          answer: "choose",
          optionId: old,
        }),
      ),
    ).toBe("409 INVALID_STATE");
    const optionId = await optionOf(id);
    const until = (validUntil: string) =>
      db.tourismProviderOption.update({
        where: { id: optionId },
        data: { validUntil: dateOnly(validUntil) },
      });
    await until(istDateString(new Date(), -1));
    expect(
      (await listTourismRequests(db, patient, c.id))[0]!.option!.expired,
    ).toBe(true);
    expect(
      await code(
        decideTourismOption(db, patient, id, { answer: "choose", optionId }),
      ),
    ).toBe("409 OPTION_EXPIRED");
    await until(istDateString(new Date()));
    await db.doctorProfile.update({
      where: { id: doctor.profileId },
      data: { verificationStatus: "SUSPENDED" },
    });
    expect(
      await code(
        decideTourismOption(db, patient, id, { answer: "choose", optionId }),
      ),
    ).toBe("409 PROVIDER_UNAVAILABLE");
    await db.doctorProfile.update({
      where: { id: doctor.profileId },
      data: { verificationStatus: "APPROVED" },
    });
    // Its last day still counts.
    expect(
      await code(
        decideTourismOption(db, patient, id, { answer: "choose", optionId }),
      ),
    ).toBe("ok");
  });

  it("has one winner in every race", async () => {
    for (let i = 0; i < 4; i++) {
      const c = await mkCase();
      const id = await sent(c.id, "DOCTOR", { answer: true });
      const optionId = await optionOf(id);
      const choose = () =>
        decideTourismOption(db, patient, id, { answer: "choose", optionId });

      // Choose against the provider taking it back.
      const [chose, withdrew] = await Promise.all([
        code(choose()),
        code(withdrawTourismOption(db, doctor.id, id, optionId)),
      ]);
      expect(
        [chose, withdrew].filter((r) => r === "ok"),
        `${chose} ${withdrew}`,
      ).toHaveLength(1);
      expect(await statusOf(id)).toBe(chose === "ok" ? "CHOSEN" : "SENT");
      expect(
        await db.tourismProviderOption.count({
          where: { requestId: id, endedAt: null },
        }),
      ).toBe(chose === "ok" ? 1 : 0);

      // Two providers chosen at once, and the same one twice.
      const again = await mkCase();
      const [d, h] = [
        await sent(again.id, "DOCTOR", { answer: true }),
        await sent(again.id, "CLINIC", { answer: true }),
      ];
      const pick = async (r: string) => ({
        answer: "choose" as const,
        optionId: await optionOf(r),
      });
      const [pd, ph] = [await pick(d), await pick(h)];
      const picks = await Promise.all([
        code(decideTourismOption(db, patient, d, pd)),
        code(decideTourismOption(db, patient, h, ph)),
        code(decideTourismOption(db, patient, d, pd)),
      ]);
      expect(
        picks.filter((r) => r === "409 ALREADY_CHOSEN").length,
        picks.join(),
      ).toBeGreaterThanOrEqual(1);
      expect(
        await db.tourismProviderRequest.count({
          where: { caseId: again.id, status: "CHOSEN" },
        }),
      ).toBe(1);
      expect(
        await db.tourismCaseEvent.count({
          where: { caseId: again.id, type: "option_chosen" },
        }),
      ).toBe(1);

      // Two colleagues answer at once; choosing against a new price.
      const third = await mkCase();
      const t = await sent(third.id, "CLINIC");
      const both = await Promise.all([
        code(sendTourismOption(db, owner, t, offer())),
        code(
          sendTourismOption(db, deskStaff, t, offer({ maxPaise: 70_000_00 })),
        ),
      ]);
      expect(both.sort()).toEqual(["409 INVALID_STATE", "ok"]);
      const now = await optionOf(t);
      const raced = await Promise.all([
        code(
          decideTourismOption(db, patient, t, {
            answer: "choose",
            optionId: now,
          }),
        ),
        code(
          sendTourismOption(
            db,
            owner,
            t,
            offer({ replaces: now, maxPaise: 99_000_00 }),
          ),
        ),
      ]);
      expect(raced.sort()).toEqual(["409 INVALID_STATE", "ok"]);
      expect(
        await db.tourismProviderOption.count({
          where: { requestId: t, endedAt: null },
        }),
      ).toBe(1);

      // Answering against the case closing: never an answer on a closed case.
      const last = await mkCase("IN_PROGRESS");
      const z = await sent(last.id, "DOCTOR");
      await Promise.all([
        code(sendTourismOption(db, doctor.id, z, offer())),
        changeTourismCaseStatus(db, coordinator, last.id, { to: "CLOSED" }),
      ]);
      expect(await statusOf(z)).toBe("CLOSED");
    }
  }, 120_000);

  it("reads the last day after the wait for the lock", async () => {
    const c = await mkCase();
    const id = await sent(c.id, "DOCTOR", { answer: true });
    const optionId = await optionOf(id);
    let pending: Promise<string> | null = null;
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "tourism_case" WHERE "id" = ${c.id} FOR UPDATE`;
      pending = code(
        decideTourismOption(db, patient, id, { answer: "choose", optionId }),
      );
      await new Promise((r) => setTimeout(r, 300));
      await tx.tourismProviderOption.update({
        where: { id: optionId },
        data: { validUntil: dateOnly(istDateString(new Date(), -1)) },
      });
    });
    expect(await pending).toBe("409 OPTION_EXPIRED");
  });
});

describe("real bookings", () => {
  it("links the patient's own upcoming booking with the chosen provider only", async () => {
    const c = await mkCase();
    const id = await sent(c.id, "DOCTOR", { answer: true });
    const mine = await mkAppointment();
    expect(await code(getTourismBookingChoices(db, patient, id))).toBe(
      "409 INVALID_STATE",
    );
    expect(await code(linkTourismBooking(db, patient, id, mine.id))).toBe(
      "409 INVALID_STATE",
    );
    await decideTourismOption(db, patient, id, {
      answer: "choose",
      optionId: await optionOf(id),
    });

    const profile = await db.patientProfile.create({
      data: {
        userId: patient,
        familyMembers: {
          create: [{ fullName: "Child", relationship: "CHILD" }],
        },
      },
      include: { familyMembers: true },
    });
    const wrong = [
      await mkAppointment({ startsAt: inDays(-1), endsAt: inDays(-1) }),
      await mkAppointment({ status: "CANCELLED" }),
      await mkAppointment({
        patientUserId: helper,
        startsAt: inDays(7),
        endsAt: inDays(7.1),
      }),
      await mkAppointment({ doctorProfileId: other.profileId }),
      await mkAppointment({
        familyMemberId: profile.familyMembers[0]!.id,
        startsAt: inDays(8),
        endsAt: inDays(8.1),
      }),
    ];
    const choices = await getTourismBookingChoices(db, patient, id);
    expect(choices.bookings.map((b) => b.id)).toEqual([mine.id]);
    expect(choices.pages).toEqual([
      { name: `Dr ${run} Rao`, href: `/book/${doctor.id}` },
    ]);
    for (const w of [...wrong, { id: "missing" }])
      expect(await code(linkTourismBooking(db, patient, id, w.id))).toBe(
        "404 BOOKING_NOT_FOUND",
      );
    for (const who of [coordinator, admin])
      expect(await code(linkTourismBooking(db, who, id, mine.id))).toBe(
        "403 FORBIDDEN",
      );

    const { linkId } = await linkTourismBooking(db, patient, id, mine.id);
    expect(await linkTourismBooking(db, patient, id, mine.id)).toEqual({
      linkId,
    });
    expect((await getTourismBookingChoices(db, patient, id)).bookings).toEqual(
      [],
    );
    // Time, provider and status, and nothing of what the visit is about.
    const seen = await listTourismBookings(db, coordinator, c.id);
    expect(seen).toEqual([
      {
        linkId,
        requestId: id,
        kind: "appointment",
        status: "CONFIRMED",
        startsAt: mine.startsAt.toISOString(),
        endsAt: mine.endsAt.toISOString(),
        providerName: `Dr ${run} Rao`,
        place: null,
      },
    ]);
    // Live: a cancellation shows without touching the link.
    await db.appointment.update({
      where: { id: mine.id },
      data: { status: "CANCELLED" },
    });
    expect((await listTourismBookings(db, coordinator, c.id))[0]).toMatchObject(
      { status: "CANCELLED" },
    );

    // Taking it off changes only the link.
    const before = await db.appointment.findUniqueOrThrow({
      where: { id: mine.id },
    });
    expect(await code(unlinkTourismBooking(db, coordinator, linkId))).toBe(
      "403 FORBIDDEN",
    );
    expect(await code(unlinkTourismBooking(db, other.id, linkId))).toBe(
      "404 NOT_FOUND",
    );
    await unlinkTourismBooking(db, patient, linkId);
    expect(
      await db.appointment.findUniqueOrThrow({ where: { id: mine.id } }),
    ).toEqual(before);
    expect(await listTourismBookings(db, patient, c.id)).toEqual([]);
  });

  it("links a lab booking, and a clinic's appointment by its branch", async () => {
    const c = await mkCase();
    const l = await sent(c.id, "LAB", { choose: true });
    const booking = await mkLabBooking();
    const unpaid = await mkLabBooking({ status: "PENDING_PAYMENT" });
    const choices = await getTourismBookingChoices(db, patient, l);
    expect(choices.bookings.map((b) => b.id)).toEqual([booking.id]);
    expect(choices.pages).toEqual([
      { name: "Blood count", href: `/lab-tests/${run}-cbc` },
    ]);
    expect(await code(linkTourismBooking(db, patient, l, unpaid.id))).toBe(
      "404 BOOKING_NOT_FOUND",
    );
    await linkTourismBooking(db, patient, l, booking.id);
    const h = await sent(c.id, "CLINIC", { choose: true });
    const elsewhere = await mkAppointment({
      startsAt: inDays(12),
      endsAt: inDays(12.1),
    });
    const visit = await mkAppointment({
      doctorProfileId: other.profileId,
      clinicBranchId: branchId,
      startsAt: inDays(8),
      endsAt: inDays(8.1),
    });
    const atClinic = await getTourismBookingChoices(db, patient, h);
    expect(atClinic.bookings).toMatchObject([
      { id: visit.id, place: `${run} Hospital` },
    ]);
    expect(atClinic.pages).toEqual([
      { name: `Dr ${run} Sen`, href: `/book/${other.id}` },
    ]);
    expect(await code(linkTourismBooking(db, patient, h, elsewhere.id))).toBe(
      "404 BOOKING_NOT_FOUND",
    );
    await linkTourismBooking(db, patient, h, visit.id);
    const seen = JSON.stringify(
      await listTourismBookings(db, coordinator, c.id),
    );
    expect(seen).not.toContain(SECRET);
    expect(seen).not.toContain("Blood count");
    expect(
      (await listTourismBookings(db, patient, c.id)).map((b) => b.kind),
    ).toEqual(["lab", "appointment"]);
  });

  it("puts a booking on one case only, also when two ask at once", async () => {
    const visit = await mkAppointment({
      startsAt: inDays(15),
      endsAt: inDays(15.1),
    });
    const a = await mkCase();
    const ra = await sent(a.id, "DOCTOR", { choose: true });
    const b = await mkCase();
    const rb = await sent(b.id, "DOCTOR", { choose: true });
    await db.tourismCase.update({
      where: { id: a.id },
      data: { status: "CONFIRMED", closedAt: null },
    });
    const results = await Promise.all(
      [ra, rb, ra, rb].map((r) =>
        code(linkTourismBooking(db, patient, r, visit.id)),
      ),
    );
    expect(results.filter((r) => r === "ok")).toHaveLength(2);
    expect(results.filter((r) => r === "409 ALREADY_LINKED")).toHaveLength(2);
    expect(
      await db.tourismBookingLink.count({ where: { appointmentId: visit.id } }),
    ).toBe(1);
    expect(
      await db.tourismCaseEvent.count({
        where: { caseId: { in: [a.id, b.id] }, type: "booking_linked" },
      }),
    ).toBe(1);
  });
});

describe("endings", () => {
  it("closes open requests with the case and leaves bookings and the choice alone", async () => {
    const c = await mkCase("IN_PROGRESS");
    const chosen = await sent(c.id, "DOCTOR", { choose: true });
    const visit = await mkAppointment({
      startsAt: inDays(20),
      endsAt: inDays(20.1),
    });
    await linkTourismBooking(db, patient, chosen, visit.id);
    const open = await sent(c.id, "CLINIC", { answer: true });
    const before = await db.appointment.findUniqueOrThrow({
      where: { id: visit.id },
    });
    await changeTourismCaseStatus(db, coordinator, c.id, { to: "CLOSED" });
    expect([await statusOf(chosen), await statusOf(open)]).toEqual([
      "CHOSEN",
      "CLOSED",
    ]);
    await expectGone(doctor.id, "doctor", chosen);
    await expectGone(owner, "clinic", open);
    expect(
      await db.appointment.findUniqueOrThrow({ where: { id: visit.id } }),
    ).toEqual(before);
    expect(await listTourismBookings(db, patient, c.id)).toHaveLength(1);
    for (const work of [
      () =>
        decideTourismOption(db, patient, chosen, {
          answer: "undo",
          optionId: "x",
        }),
      () => takeBackTourismRequest(db, patient, chosen),
      () => withdrawTourismRequest(db, coordinator, open),
    ])
      expect(await code(work())).toBe("409 INVALID_STATE");
    const [closed] = await db.tourismCaseEvent.findMany({
      where: { caseId: c.id, type: "requests_closed" },
    });
    expect(closed).toMatchObject({ data: { count: 1 }, visibility: "STAFF" });
  });

  it("writes no words of anybody in the timeline, the audit log or a notice", async () => {
    const c = await mkCase();
    const id = await sent(c.id, "DOCTOR");
    await askTourismPatient(db, doctor.id, id, `${SECRET}?`);
    const q = await db.tourismProviderQuestion.findFirstOrThrow({
      where: { requestId: id },
    });
    await answerTourismQuestion(db, patient, id, {
      questionId: q.id,
      answer: SECRET,
    });
    await sendTourismOption(db, doctor.id, id, offer());
    await decideTourismOption(db, patient, id, {
      answer: "choose",
      optionId: await optionOf(id),
    });
    const [events, audit, notices] = await Promise.all([
      db.tourismCaseEvent.findMany({ where: { caseId: c.id } }),
      db.auditLog.findMany({ where: { entityId: c.id } }),
      db.inAppNotification.findMany({ where: { userId: { in: userIds } } }),
    ]);
    expect(events.map((e) => e.type)).toEqual(
      expect.arrayContaining([
        "request_created",
        "request_approved",
        "request_asked",
        "request_answered",
        "option_sent",
        "option_chosen",
      ]),
    );
    expect(audit.map((a) => a.action)).toContain("tourism_case.option_chosen");
    const all = JSON.stringify([events, audit, notices]);
    for (const hidden of [SECRET, "5000000", `Dr ${run} Rao`])
      expect(all).not.toContain(hidden);
    // The provider's notice does not even name the case.
    const theirs = notices.filter(
      (n) => n.userId === doctor.id && !n.href?.startsWith("/patient/"),
    );
    expect(theirs.length).toBeGreaterThan(0);
    for (const n of theirs) {
      expect(n.href).toBe("/doctor/travel-requests");
      expect(JSON.stringify(n)).not.toMatch(/MT-|TR-/);
    }
    expect(notices.some((n) => n.userId === billingStaff)).toBe(false);
    expect(notices.some((n) => n.userId === coordinator)).toBe(true);
  });

  it("deletes providers, bookings and people as before", async () => {
    const c = await mkCase();
    const [d, clinic] = [
      await mkDoctor("Gone"),
      await mkClinic("Gone", true, [{ userId: owner, role: "OWNER" }]),
    ];
    await db.labTest.create({
      data: {
        clinicId: clinic.id,
        slug: `${run}-gone`,
        name: "Test",
        pricePaise: 100,
      },
    });
    const rd = await createTourismRequest(
      db,
      coordinator,
      c.id,
      input("DOCTOR", { providerId: d.profileId }),
    );
    const rl = await createTourismRequest(
      db,
      coordinator,
      c.id,
      input("LAB", { providerId: clinic.id }),
    );
    const [visit, lab] = [
      await mkAppointment({ startsAt: inDays(25), endsAt: inDays(25.1) }),
      await mkLabBooking({ slotStart: inDays(25), slotEnd: inDays(25.1) }),
    ];
    await db.tourismBookingLink.createMany({
      data: [
        { caseId: c.id, appointmentId: visit.id, requestId: rd.id },
        { caseId: c.id, labBookingId: lab.id, requestId: rl.id },
      ],
    });
    const links = () =>
      db.tourismBookingLink.count({ where: { caseId: c.id } });
    await db.user.delete({ where: { id: d.id } });
    await db.clinic.delete({ where: { id: clinic.id } });
    expect(
      await db.tourismProviderRequest.count({ where: { caseId: c.id } }),
    ).toBe(0);
    expect(await links()).toBe(2);
    await db.appointment.delete({ where: { id: visit.id } });
    await db.labBooking.delete({ where: { id: lab.id } });
    expect(await links()).toBe(0);
    // The writer of a request leaves; the request stays.
    const temp = await mkUser("temp", {
      roles: { create: { role: "SUPER_ADMIN" } },
    });
    const { id } = await createTourismRequest(db, temp, c.id, input("DOCTOR"));
    await db.user.delete({ where: { id: temp } });
    expect(
      (await db.tourismProviderRequest.findUniqueOrThrow({ where: { id } }))
        .createdByUserId,
    ).toBeNull();
  });

  it("exports everything, then erases the words, the estimates and the links", async () => {
    const leaver = await mkUser("leaver");
    const c = await mkCase("PROVIDER_MATCHING", leaver);
    const { id } = await createTourismRequest(
      db,
      coordinator,
      c.id,
      input("DOCTOR", { includeDates: true, includeLanguage: true }),
    );
    await answerTourismRequestApproval(db, leaver, id, yes());
    await askTourismPatient(db, doctor.id, id, `${SECRET}?`);
    const q = await db.tourismProviderQuestion.findFirstOrThrow({
      where: { requestId: id },
    });
    await answerTourismQuestion(db, leaver, id, {
      questionId: q.id,
      answer: `${SECRET} yes`,
    });
    await sendTourismOption(db, doctor.id, id, offer());
    await decideTourismOption(db, leaver, id, {
      answer: "choose",
      optionId: await optionOf(id),
    });
    const visit = await mkAppointment({
      patientUserId: leaver,
      startsAt: inDays(30),
      endsAt: inDays(30.1),
    });
    await linkTourismBooking(db, leaver, id, visit.id);
    const waiting = await createTourismRequest(
      db,
      coordinator,
      c.id,
      input("LAB"),
    );

    const { payload } = await processExportRequest(
      db,
      (await requestDataExport(db, leaver)).id,
    );
    const [trip] = (
      payload as unknown as { tourism: { cases: Record<string, object[]>[] } }
    ).tourism.cases;
    expect(trip!.providerRequests).toMatchObject([
      {
        provider: `Dr ${run} Rao`,
        treatment: `${SECRET} transplant`,
        message: `${SECRET} asks about July`,
        preferredLanguage: "ta",
        approvedTextVersion: TOURISM_REQUEST_TEXT_VERSION,
        questions: [{ question: `${SECRET}?`, answer: `${SECRET} yes` }],
        estimates: [
          { service: `${SECRET} transplant and stay`, minPaise: 50_000_00 },
        ],
      },
      { kind: "LAB", status: "AWAITING_APPROVAL" },
    ]);
    expect(trip!.linkedBookings).toMatchObject([
      { appointmentId: visit.id, labBookingId: null },
    ]);

    await processErasureRequest(
      db,
      (await requestDataErasure(db, leaver)).id,
      admin,
    );
    await expectGone(doctor.id, "doctor", id);
    const rows = await db.tourismProviderRequest.findMany({
      where: { caseId: c.id },
      include: { questions: true, options: true, bookings: true },
    });
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      expect(r).toMatchObject({
        treatment: null,
        message: null,
        travelFrom: null,
        travelTo: null,
        preferredLanguage: null,
        questions: [],
        options: [],
        bookings: [],
      });
    }
    expect(await statusOf(waiting.id)).toBe("CLOSED");
    expect(JSON.stringify(rows)).not.toContain(SECRET);
  });
});
