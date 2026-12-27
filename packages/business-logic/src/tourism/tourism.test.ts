import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma as db } from "@docbook/database";
import {
  answerTourismInvite,
  assignTourismCoordinator,
  changeTourismCaseStatus,
  createTourismCase,
  getTourismCase,
  getTourismConfig,
  grantTourismConsent,
  inviteTourismMember,
  listMyTourismCases,
  listMyTourismInvitations,
  listTourismCasesForStaff,
  listTourismConsents,
  listTourismMembers,
  removeTourismMember,
  revokeTourismConsent,
  tourismGrantAllowsRecord,
  withdrawTourismInvite,
  type TourismStatus,
} from ".";
import { readHealthRecordFile } from "../engagement/health-record";
import {
  processErasureRequest,
  processExportRequest,
  requestDataErasure,
  requestDataExport,
} from "../privacy/service";
import {
  bustSettingCache,
  SETTINGS_DEFS,
  validateSettingValue,
} from "../settings/service";

/* Real database. Everything made here carries this prefix and is removed. */
const run = `tt${Date.now().toString(36)}`;
const KEY = "tourism.enabled";
const DAY = 86_400_000;
/** Words that must never reach the timeline or the audit log. */
const SECRET = "Zyxknee";
const NOT_FOUND = { code: "NOT_FOUND", status: 404 };

let n = 0;
const userIds: string[] = [];
const clinicIds: string[] = [];
const phoneBase = 6_000_000_000 + Math.floor(Math.random() * 3_000_000_000);

async function mkUser(label: string, admin = false) {
  n += 1;
  // Random first: erasure builds its placeholder email from the first 8.
  const id = `${randomUUID().slice(0, 8)}_${run}_${label}`;
  const phone = `+91${phoneBase + n}`;
  await db.user.create({
    data: {
      id,
      name: `${SECRET} ${label}`,
      email: `${id}@example.com`.toLowerCase(),
      phone,
      phoneVerifiedAt: new Date(),
      ...(admin ? { roles: { create: { role: "SUPER_ADMIN" } } } : {}),
    },
  });
  userIds.push(id);
  return { id, phone };
}

async function mkDoctor(label: string) {
  const user = await mkUser(label);
  const profile = await db.doctorProfile.create({
    data: { userId: user.id, slug: user.id, verificationStatus: "APPROVED" },
  });
  return { ...user, profileId: profile.id };
}

async function mkClinic(ownerId: string) {
  n += 1;
  const clinic = await db.clinic.create({
    data: {
      name: `${SECRET} clinic`,
      slug: `${run}-clinic-${n}`,
      verificationStatus: "APPROVED",
      memberships: { create: { userId: ownerId, role: "OWNER" } },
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
  return { id: clinic.id, branchId: clinic.branches[0]!.id };
}

const mkRecord = (ownerUserId: string) =>
  db.healthRecord.create({
    data: {
      ownerUserId,
      title: `${SECRET} report`,
      recordDate: new Date(),
      objectKey: `${run}/missing.pdf`,
      contentType: "application/pdf",
      sizeBytes: 1,
      sharedWithDoctors: false,
    },
  });

async function setSwitch(value: string | null) {
  if (value === null)
    await db.systemSetting.deleteMany({ where: { key: KEY } });
  else {
    await db.systemSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, category: "labs", value },
      update: { value },
    });
  }
  await bustSettingCache(KEY);
}

const input = {
  treatmentInterest: `${SECRET} replacement`,
  destinationCity: "Chennai",
  accessibilityNeeds: `${SECRET} wheelchair`,
  summary: `${SECRET} pain for two years`,
};
const mkCase = (patientId: string) => createTourismCase(db, patientId, input);
const inDays = (d: number) => new Date(Date.now() + d * DAY);
const consent = {
  purpose: "treatment_options" as const,
  textVersion: "draft-1",
  textLanguage: "en",
};
const PATH: TourismStatus[] = [
  "TRIAGE",
  "PROVIDER_MATCHING",
  "OPTIONS_READY",
  "CONFIRMED",
  "IN_PROGRESS",
  "CLOSED",
];

async function join(
  patientId: string,
  caseId: string,
  who: { id: string; phone: string },
  seesDocuments = false,
) {
  await inviteTourismMember(db, patientId, caseId, {
    phone: who.phone,
    role: "COMPANION",
    seesDocuments,
  });
  const member = await db.tourismCaseMember.findUniqueOrThrow({
    where: { caseId_userId: { caseId, userId: who.id } },
  });
  await answerTourismInvite(db, who.id, member.id, "accept");
  return member.id;
}

let settingBefore: Awaited<ReturnType<typeof db.systemSetting.findUnique>>;
let patient: Awaited<ReturnType<typeof mkUser>>;
let stranger: Awaited<ReturnType<typeof mkUser>>;
let admin: Awaited<ReturnType<typeof mkUser>>;

beforeAll(async () => {
  settingBefore = await db.systemSetting.findUnique({ where: { key: KEY } });
  patient = await mkUser("patient");
  stranger = await mkUser("stranger");
  admin = await mkUser("admin", true);
});

beforeEach(() => setSwitch("true"));

afterAll(async () => {
  if (settingBefore) {
    const { value, category, updatedById } = settingBefore;
    await db.systemSetting.update({
      where: { key: KEY },
      data: { value, category, updatedById },
    });
    await bustSettingCache(KEY);
  } else await setSwitch(null);
  const cases = await db.tourismCase.findMany({
    where: { patientUserId: { in: userIds } },
    select: { id: true },
  });
  const requests = await db.privacyRequest.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  });
  await db.auditLog.deleteMany({
    where: { entityId: { in: [...cases, ...requests].map((r) => r.id) } },
  });
  await db.privacyRequest.deleteMany({ where: { userId: { in: userIds } } });
  await db.caregiverLink.deleteMany({
    where: { patientUserId: { in: userIds } },
  });
  await db.clinic.deleteMany({ where: { id: { in: clinicIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("medical tourism switch", () => {
  it("is off unless the saved value is exactly true", async () => {
    for (const value of [null, "", "  ", "TRUE", "yes", "1", "on", "false"]) {
      await setSwitch(value);
      expect(await getTourismConfig(db), String(value)).toEqual({
        enabled: false,
      });
    }
    await setSwitch("true");
    expect(await getTourismConfig(db)).toEqual({ enabled: true });
  });

  it("is a listed on/off setting", () => {
    expect(SETTINGS_DEFS.labs.map((d) => d.key)).toContain(KEY);
    expect(validateSettingValue(KEY, "true")).toBeNull();
    expect(validateSettingValue(KEY, "false")).toBeNull();
    expect(validateSettingValue(KEY, "maybe")).toBeTruthy();
  });

  it("refuses everything but revoking while off", async () => {
    const doctor = await mkDoctor("offdoctor");
    const record = await mkRecord(patient.id);
    const c = await mkCase(patient.id);
    const grant = await grantTourismConsent(db, patient.id, c.id, {
      ...consent,
      recipientDoctorProfileId: doctor.profileId,
      recordIds: [record.id],
      expiresAt: inDays(5),
    });
    await setSwitch("false");
    const calls: (() => Promise<unknown>)[] = [
      () => mkCase(patient.id),
      () => getTourismCase(db, patient.id, c.id),
      () => getTourismCase(db, admin.id, c.id),
      () => listMyTourismCases(db, patient.id),
      () => listTourismCasesForStaff(db, admin.id),
      () => assignTourismCoordinator(db, admin.id, c.id, admin.id),
      () => changeTourismCaseStatus(db, admin.id, c.id, { to: "TRIAGE" }),
      () =>
        inviteTourismMember(db, patient.id, c.id, {
          phone: stranger.phone,
          role: "COMPANION",
        }),
      () =>
        withdrawTourismInvite(db, patient.id, c.id, { phone: stranger.phone }),
      () => listMyTourismInvitations(db, stranger.id),
      () => answerTourismInvite(db, stranger.id, "x", "accept"),
      () => removeTourismMember(db, patient.id, c.id, "x"),
      () => listTourismMembers(db, patient.id, c.id),
      () => listTourismConsents(db, patient.id, c.id),
      () =>
        grantTourismConsent(db, patient.id, c.id, {
          ...consent,
          recipientDoctorProfileId: doctor.profileId,
          recordIds: [record.id],
          expiresAt: inDays(5),
        }),
    ];
    for (const call of calls)
      await expect(call()).rejects.toMatchObject(NOT_FOUND);

    await revokeTourismConsent(db, patient.id, grant.id);
    const after = await db.tourismConsentGrant.findUniqueOrThrow({
      where: { id: grant.id },
    });
    expect(after.revokedAt).not.toBeNull();
    expect(after.revokedByUserId).toBe(patient.id);
  });
});

describe("medical tourism cases", () => {
  it("checks what the patient typed", async () => {
    // 27/12/2026 19:00 UTC is already 28/12/2026 in India.
    const now = new Date("2026-12-27T19:00:00Z");
    const bad: Partial<Parameters<typeof createTourismCase>[2]>[] = [
      { treatmentInterest: "  " },
      { treatmentInterest: "x".repeat(161) },
      { destinationCity: "" },
      { summary: "x".repeat(2001) },
      { accessibilityNeeds: "x".repeat(501) },
      { travelFrom: "2026-12-27" },
      { travelFrom: "2027-02-30" },
      { travelFrom: "01/02/2027" },
      { travelFrom: "2027-02-10", travelTo: "2027-02-09" },
      { partySize: 0 },
      { partySize: 21 },
      { partySize: 1.5 },
      { homeCountry: "United Kingdom" },
    ];
    for (const patch of bad) {
      await expect(
        createTourismCase(db, patient.id, { ...input, ...patch }, now),
        JSON.stringify(patch).slice(0, 60),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
    }
    const ok = await createTourismCase(
      db,
      patient.id,
      {
        ...input,
        travelFrom: "2026-12-28",
        travelTo: "2026-12-28",
        homeCountry: "gb",
      },
      now,
    );
    expect(ok).toMatchObject({
      status: "SUBMITTED",
      destinationCountry: "IN",
      homeCountry: "GB",
      travelFrom: "2026-12-28",
      travelTo: "2026-12-28",
      partySize: 1,
      myRole: "PATIENT",
      nextStatuses: ["PAUSED", "CANCELLED"],
    });
    expect(ok.reference).toMatch(/^MT-[2-9A-HJKMNP-Z]{10}$/);
    expect(ok).not.toHaveProperty("coordinatorUserId");
    expect(
      (await listMyTourismCases(db, patient.id)).map((c) => c.id),
    ).toContain(ok.id);
    expect(await listMyTourismCases(db, stranger.id)).toEqual([]);
  });

  it("walks the whole path, with pause and resume, and stops at closed", async () => {
    const c = await mkCase(patient.id);
    await expect(
      changeTourismCaseStatus(db, patient.id, c.id, { to: "TRIAGE" }),
    ).rejects.toMatchObject({ code: "INVALID_STATE", status: 409 });
    await expect(
      changeTourismCaseStatus(db, admin.id, c.id, { to: "CONFIRMED" }),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });

    await changeTourismCaseStatus(db, admin.id, c.id, { to: "TRIAGE" });
    const paused = await changeTourismCaseStatus(db, patient.id, c.id, {
      to: "PAUSED",
    });
    expect(paused).toMatchObject({
      pausedFromStatus: "TRIAGE",
      nextStatuses: ["TRIAGE", "CANCELLED"],
    });
    await expect(
      changeTourismCaseStatus(db, admin.id, c.id, { to: "PROVIDER_MATCHING" }),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
    const back = await changeTourismCaseStatus(db, admin.id, c.id, {
      to: "TRIAGE",
    });
    expect(back.pausedFromStatus).toBeNull();

    for (const to of PATH.slice(1)) {
      await changeTourismCaseStatus(db, admin.id, c.id, {
        to,
        closureReason: `${SECRET} is done`,
      });
    }
    const done = await getTourismCase(db, patient.id, c.id);
    expect(done.status).toBe("CLOSED");
    expect(done.closureReason).toBe(`${SECRET} is done`);
    expect(done.closedAt).not.toBeNull();
    expect(done.nextStatuses).toEqual([]);
    for (const to of ["CANCELLED", "IN_PROGRESS", "PAUSED"] as const) {
      await expect(
        changeTourismCaseStatus(db, admin.id, c.id, { to }),
      ).rejects.toMatchObject({ code: "INVALID_STATE" });
    }
    await expect(
      assignTourismCoordinator(db, admin.id, c.id, admin.id),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
  });

  it("lets one of several simultaneous changes win", async () => {
    const c = await mkCase(patient.id);
    const results = await Promise.allSettled([
      changeTourismCaseStatus(db, admin.id, c.id, { to: "TRIAGE" }),
      changeTourismCaseStatus(db, patient.id, c.id, { to: "CANCELLED" }),
      changeTourismCaseStatus(db, patient.id, c.id, { to: "PAUSED" }),
      changeTourismCaseStatus(db, admin.id, c.id, { to: "TRIAGE" }),
    ]);
    // All four read SUBMITTED or a later status; none is applied on top of a
    // status it did not check, so the log is one unbroken chain.
    const events = await db.tourismCaseEvent.findMany({
      where: { caseId: c.id, type: "status_changed" },
    });
    const won = results.filter((r) => r.status === "fulfilled").length;
    expect(won).toBeGreaterThanOrEqual(1);
    expect(events).toHaveLength(won);
    const froms = events.map((e) => (e.data as { from: string }).from);
    expect(new Set(froms).size).toBe(froms.length);
    expect(
      await db.auditLog.count({
        where: { entityId: c.id, action: "tourism_case.status_changed" },
      }),
    ).toBe(won);
  });

  it("refuses a change checked against a status that has moved on", async () => {
    const c = await mkCase(patient.id);
    // The case moves between the check and the write.
    let moved = false;
    const racing = new Proxy(db, {
      get(target, prop) {
        if (prop !== "$transaction") return Reflect.get(target, prop);
        return async (fn: never) => {
          if (!moved) {
            moved = true;
            await changeTourismCaseStatus(db, admin.id, c.id, { to: "TRIAGE" });
          }
          return target.$transaction(fn);
        };
      },
    });
    await expect(
      changeTourismCaseStatus(racing, patient.id, c.id, { to: "CANCELLED" }),
    ).rejects.toMatchObject({ code: "INVALID_STATE", status: 409 });
    expect((await getTourismCase(db, patient.id, c.id)).status).toBe("TRIAGE");
  });

  it("pages the staff list and keeps everyone else out", async () => {
    const mine = await mkUser("pager");
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) ids.unshift((await mkCase(mine.id)).id);
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: Awaited<ReturnType<typeof listTourismCasesForStaff>> =
        await listTourismCasesForStaff(db, admin.id, {
          coordinator: "unassigned",
          limit: 2,
          cursor,
        });
      expect(page.cases.length).toBeLessThanOrEqual(2);
      seen.push(...page.cases.map((c) => c.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.filter((id) => ids.includes(id))).toEqual(ids);
    await expect(
      listTourismCasesForStaff(db, patient.id),
    ).rejects.toMatchObject(NOT_FOUND);
  });
});

describe("medical tourism access", () => {
  it("answers the same for a missing case and someone else's", async () => {
    const c = await mkCase(patient.id);
    const missing = await getTourismCase(db, stranger.id, "nope").catch(
      (e) => e,
    );
    const others = await getTourismCase(db, stranger.id, c.id).catch((e) => e);
    expect(missing).toMatchObject(NOT_FOUND);
    expect([others.code, others.status, others.message]).toEqual([
      missing.code,
      missing.status,
      missing.message,
    ]);
    await expect(
      changeTourismCaseStatus(db, stranger.id, c.id, { to: "CANCELLED" }),
    ).rejects.toMatchObject(NOT_FOUND);
  });

  it("gives a relative with a CaregiverLink nothing", async () => {
    const relative = await mkUser("relative");
    await db.caregiverLink.create({
      data: {
        caregiverUserId: relative.id,
        patientUserId: patient.id,
        relation: "son",
        status: "ACTIVE",
        approvedAt: new Date(),
      },
    });
    const c = await mkCase(patient.id);
    await expect(getTourismCase(db, relative.id, c.id)).rejects.toMatchObject(
      NOT_FOUND,
    );
  });

  it("opens to a member only between accepting and being removed", async () => {
    const friend = await mkUser("friend");
    const c = await mkCase(patient.id);
    await inviteTourismMember(db, patient.id, c.id, {
      phone: friend.phone,
      role: "COMPANION",
    });
    await expect(getTourismCase(db, friend.id, c.id)).rejects.toMatchObject(
      NOT_FOUND,
    );
    const [invite] = await listMyTourismInvitations(db, friend.id);
    expect(Object.keys(invite!).sort()).toEqual(
      ["id", "invitedAt", "patientName", "role", "seesDocuments"].sort(),
    );
    // Only the invitee answers.
    for (const other of [stranger, patient, admin]) {
      await expect(
        answerTourismInvite(db, other.id, invite!.id, "accept"),
      ).rejects.toMatchObject(NOT_FOUND);
    }
    await answerTourismInvite(db, friend.id, invite!.id, "accept");
    await expect(
      answerTourismInvite(db, friend.id, invite!.id, "decline"),
    ).rejects.toMatchObject(NOT_FOUND);

    const seen = await getTourismCase(db, friend.id, c.id);
    expect(seen).toMatchObject({
      myRole: "MEMBER",
      nextStatuses: [],
      destinationCity: "Chennai",
      treatmentInterest: null,
      summary: null,
    });
    const forbidden = { code: "FORBIDDEN", status: 403 };
    await expect(
      changeTourismCaseStatus(db, friend.id, c.id, { to: "CANCELLED" }),
    ).rejects.toMatchObject(forbidden);
    await expect(
      inviteTourismMember(db, friend.id, c.id, {
        phone: stranger.phone,
        role: "COMPANION",
      }),
    ).rejects.toMatchObject(forbidden);
    await expect(
      listTourismConsents(db, friend.id, c.id),
    ).rejects.toMatchObject(forbidden);
    await expect(
      removeTourismMember(db, admin.id, c.id, invite!.id),
    ).rejects.toMatchObject(forbidden);

    await removeTourismMember(db, patient.id, c.id, invite!.id);
    await expect(getTourismCase(db, friend.id, c.id)).rejects.toMatchObject(
      NOT_FOUND,
    );
    expect(await listMyTourismCases(db, friend.id)).toEqual([]);
  });

  it("shows health details to a member only when the patient chose to", async () => {
    const friend = await mkUser("trusted");
    const c = await mkCase(patient.id);
    await join(patient.id, c.id, friend, true);
    expect((await getTourismCase(db, friend.id, c.id)).summary).toBe(
      input.summary,
    );
  });

  it("does not tell the patient whether a number has an account", async () => {
    const known = await mkUser("known");
    const unverified = await mkUser("unverified");
    await db.user.update({
      where: { id: unverified.id },
      data: { phoneVerifiedAt: null },
    });
    const c = await mkCase(patient.id);
    const invite = (phone: string) =>
      inviteTourismMember(db, patient.id, c.id, { phone, role: "CAREGIVER" });
    const nobody = `+91${phoneBase + 999_999}`;
    const before = await getTourismCase(db, patient.id, c.id);
    const answers = [
      await invite(known.phone),
      await invite(known.phone),
      await invite(unverified.phone),
      await invite(nobody),
      await withdrawTourismInvite(db, patient.id, c.id, { phone: nobody }),
    ];
    for (const a of answers) expect(a).toEqual({ ok: true });
    expect(await listTourismMembers(db, patient.id, c.id)).toEqual([]);
    expect((await getTourismCase(db, patient.id, c.id)).events).toEqual(
      before.events,
    );
    expect(await listMyTourismInvitations(db, unverified.id)).toEqual([]);

    // Declining stays private too, and withdrawing works on a pending one.
    const [pending] = await listMyTourismInvitations(db, known.id);
    await answerTourismInvite(db, known.id, pending!.id, "decline");
    expect(await listTourismMembers(db, patient.id, c.id)).toEqual([]);
    await invite(known.phone);
    await withdrawTourismInvite(db, patient.id, c.id, { phone: known.phone });
    expect(await listMyTourismInvitations(db, known.id)).toEqual([]);
    expect((await getTourismCase(db, patient.id, c.id)).events).toEqual(
      before.events,
    );
    // Staff see the attempts.
    expect(await listTourismMembers(db, admin.id, c.id)).toHaveLength(1);
  });

  it("follows the coordinator assignment and the admin role", async () => {
    const first = await mkUser("coord1", true);
    const second = await mkUser("coord2", true);
    const c = await mkCase(patient.id);
    for (const bad of [stranger.id, patient.id]) {
      await expect(
        assignTourismCoordinator(db, admin.id, c.id, bad),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    }
    await expect(
      assignTourismCoordinator(db, patient.id, c.id, first.id),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await assignTourismCoordinator(db, admin.id, c.id, first.id);
    expect(await getTourismCase(db, first.id, c.id)).toMatchObject({
      myRole: "COORDINATOR",
      coordinatorUserId: first.id,
    });
    expect((await getTourismCase(db, admin.id, c.id)).myRole).toBe("OPS");

    await assignTourismCoordinator(db, admin.id, c.id, second.id);
    // Still a Super Admin: sees it as operations, no longer as coordinator.
    expect((await getTourismCase(db, first.id, c.id)).myRole).toBe("OPS");
    // Former coordinator and current coordinator, both demoted.
    await db.userRole.deleteMany({
      where: { userId: { in: [first.id, second.id] } },
    });
    for (const demoted of [first, second]) {
      await expect(getTourismCase(db, demoted.id, c.id)).rejects.toMatchObject(
        NOT_FOUND,
      );
      await expect(
        listTourismCasesForStaff(db, demoted.id),
      ).rejects.toMatchObject(NOT_FOUND);
    }

    // The assignment is on the staff timeline only.
    const types = (events: { type: string }[]) => events.map((e) => e.type);
    expect(types((await getTourismCase(db, admin.id, c.id)).events)).toContain(
      "coordinator_assigned",
    );
    const own = await getTourismCase(db, patient.id, c.id);
    expect(types(own.events)).toEqual(["created"]);
    expect(own.events[0]).not.toHaveProperty("actorUserId");
  });

  it("treats a Super Admin's own case as a patient's", async () => {
    const boss = await mkUser("boss", true);
    const c = await mkCase(boss.id);
    await expect(
      assignTourismCoordinator(db, boss.id, c.id, admin.id),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      changeTourismCaseStatus(db, boss.id, c.id, { to: "TRIAGE" }),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
  });
});

describe("tourismGrantAllowsRecord", () => {
  let doctor: Awaited<ReturnType<typeof mkDoctor>>;
  let other: Awaited<ReturnType<typeof mkDoctor>>;
  beforeAll(async () => {
    doctor = await mkDoctor("doctor");
    other = await mkDoctor("otherdoctor");
  });

  /** A working grant; each test breaks exactly one thing. */
  async function setup(clinicId?: string) {
    const c = await mkCase(patient.id);
    const record = await mkRecord(patient.id);
    const grant = await grantTourismConsent(db, patient.id, c.id, {
      ...consent,
      ...(clinicId
        ? { recipientClinicId: clinicId }
        : { recipientDoctorProfileId: doctor.profileId }),
      recordIds: [record.id],
      expiresAt: inDays(10),
    });
    const allows = (viewer = doctor.id, recordId = record.id, now?: Date) =>
      tourismGrantAllowsRecord(db, viewer, recordId, now);
    return { c, record, grant, allows };
  }

  it("allows the named doctor, the listed record, until it ends", async () => {
    const { allows, grant, record } = await setup();
    expect(await allows()).toBe(true);
    const end = new Date(grant.expiresAt);
    expect(await allows(doctor.id, record.id, new Date(+end - 1))).toBe(true);
    expect(await allows(doctor.id, record.id, end)).toBe(false);
  });

  it("denies other viewers and other records", async () => {
    const { allows } = await setup();
    for (const viewer of [other, stranger, admin]) {
      expect(await allows(viewer.id)).toBe(false);
    }
    expect(await allows(doctor.id, "missing")).toBe(false);
    // Same patient, not listed.
    expect(await allows(doctor.id, (await mkRecord(patient.id)).id)).toBe(
      false,
    );
    // Another patient's.
    expect(await allows(doctor.id, (await mkRecord(stranger.id)).id)).toBe(
      false,
    );
  });

  it("stops when the patient revokes, and only the patient can", async () => {
    const { allows, grant } = await setup();
    for (const viewer of [doctor, admin, stranger]) {
      await expect(
        revokeTourismConsent(db, viewer.id, grant.id),
      ).rejects.toMatchObject(NOT_FOUND);
    }
    expect(await allows()).toBe(true);
    await revokeTourismConsent(db, patient.id, grant.id);
    await revokeTourismConsent(db, patient.id, grant.id); // no-op
    expect(await allows()).toBe(false);
    expect(
      await db.auditLog.count({
        where: {
          action: "tourism_case.consent_revoked",
          metadata: { path: ["grantId"], equals: grant.id },
        },
      }),
    ).toBe(1);
  });

  it("stops when the switch is off", async () => {
    const { allows } = await setup();
    await setSwitch("false");
    expect(await allows()).toBe(false);
  });

  it("stops when the case is cancelled or closed, not when paused", async () => {
    const { allows, c } = await setup();
    await changeTourismCaseStatus(db, patient.id, c.id, { to: "PAUSED" });
    expect(await allows()).toBe(true);
    await changeTourismCaseStatus(db, patient.id, c.id, { to: "CANCELLED" });
    expect(await allows()).toBe(false);

    const second = await setup();
    for (const to of PATH) {
      await changeTourismCaseStatus(db, admin.id, second.c.id, { to });
    }
    expect(await second.allows()).toBe(false);
  });

  it("stops when the record changes owner or is deleted", async () => {
    const { allows, record, grant } = await setup();
    await db.healthRecord.update({
      where: { id: record.id },
      data: { ownerUserId: stranger.id },
    });
    expect(await allows()).toBe(false);
    await db.healthRecord.delete({ where: { id: record.id } });
    expect(await allows()).toBe(false);
    expect(
      await db.tourismConsentRecord.count({ where: { grantId: grant.id } }),
    ).toBe(0);
  });

  it("stops while the doctor is not verified", async () => {
    const { allows } = await setup();
    const set = (verificationStatus: "SUSPENDED" | "APPROVED") =>
      db.doctorProfile.update({
        where: { id: doctor.profileId },
        data: { verificationStatus },
      });
    await set("SUSPENDED");
    expect(await allows()).toBe(false);
    await set("APPROVED");
    expect(await allows()).toBe(true);
  });

  it("reaches a clinic's active doctors, not its owner or former doctors", async () => {
    const owner = await mkUser("owner");
    const staff = await mkUser("staff");
    const clinic = await mkClinic(owner.id);
    await db.clinicMembership.create({
      data: { clinicId: clinic.id, userId: staff.id, role: "STAFF" },
    });
    const link = await db.clinicDoctorAssociation.create({
      data: {
        clinicId: clinic.id,
        clinicBranchId: clinic.branchId,
        doctorProfileId: doctor.profileId,
        status: "ACTIVE",
      },
    });
    const { allows } = await setup(clinic.id);
    expect(await allows()).toBe(true);
    for (const viewer of [owner, staff, other]) {
      expect(await allows(viewer.id)).toBe(false);
    }
    for (const status of ["INVITED", "SUSPENDED", "ENDED"] as const) {
      await db.clinicDoctorAssociation.update({
        where: { id: link.id },
        data: { status },
      });
      expect(await allows(), status).toBe(false);
    }
  });

  it("T0 guard: a grant does not open the file through readHealthRecordFile", async () => {
    const { allows, record } = await setup();
    expect(await allows()).toBe(true);
    await expect(
      readHealthRecordFile(db, doctor.id, record.id),
    ).rejects.toMatchObject({ ...NOT_FOUND, message: "Record not found." });
    // The owner gets past the check and fails later, on the missing test file.
    const owner = await readHealthRecordFile(db, patient.id, record.id).catch(
      (e) => e,
    );
    expect(owner).toBeInstanceOf(Error);
    expect(owner.code).not.toBe("NOT_FOUND");
  });

  it("checks what is granted, to whom and for how long", async () => {
    const c = await mkCase(patient.id);
    const record = await mkRecord(patient.id);
    const theirs = await mkRecord(stranger.id);
    const pending = await mkDoctor("pendingdoctor");
    await db.doctorProfile.update({
      where: { id: pending.profileId },
      data: { verificationStatus: "PENDING" },
    });
    const good = {
      ...consent,
      recipientDoctorProfileId: doctor.profileId,
      recordIds: [record.id],
      expiresAt: inDays(5),
    };
    const bad = [
      { recipientDoctorProfileId: null },
      { recipientClinicId: "x" },
      { recipientDoctorProfileId: pending.profileId },
      { recipientDoctorProfileId: "missing" },
      { recordIds: [] },
      { recordIds: [record.id, theirs.id] },
      { recordIds: ["missing"] },
      { expiresAt: inDays(-1) },
      { expiresAt: inDays(200) },
      { expiresAt: new Date("nope") },
      { purpose: "marketing" as never },
      { textVersion: "" },
      { textLanguage: "xx" },
    ];
    for (const patch of bad) {
      await expect(
        grantTourismConsent(db, patient.id, c.id, { ...good, ...patch }),
        JSON.stringify(patch),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    }
    await expect(
      grantTourismConsent(db, admin.id, c.id, good),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      grantTourismConsent(db, stranger.id, c.id, good),
    ).rejects.toMatchObject(NOT_FOUND);
    await changeTourismCaseStatus(db, patient.id, c.id, { to: "CANCELLED" });
    await expect(
      grantTourismConsent(db, patient.id, c.id, good),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
    // The database refuses two recipients, or none, by itself.
    for (const row of [
      {},
      { recipientDoctorProfileId: doctor.profileId, recipientClinicId: "x" },
    ]) {
      await expect(
        db.tourismConsentGrant.create({
          data: {
            ...consent,
            ...row,
            caseId: c.id,
            patientUserId: patient.id,
            expiresAt: inDays(1),
          },
        }),
      ).rejects.toThrow(/recipient_xor_check/);
    }
  });
});

describe("medical tourism timeline, export and erasure", () => {
  it("writes no names or free text, exports, then erases", async () => {
    const me = await mkUser("leaver");
    const friend = await mkUser("helper");
    const pending = await mkUser("pendinghelper");
    const doctor = await mkDoctor("grantee");
    const c = await createTourismCase(db, me.id, {
      ...input,
      travelFrom: inDays(40).toISOString().slice(0, 10),
      partySize: 3,
      preferredLanguage: "English",
      homeCountry: "AE",
    });
    const closed = await mkCase(me.id);
    await changeTourismCaseStatus(db, me.id, closed.id, {
      to: "CANCELLED",
      closureReason: `${SECRET} got better`,
    });
    await assignTourismCoordinator(db, admin.id, c.id, admin.id);
    await join(me.id, c.id, friend);
    await inviteTourismMember(db, me.id, c.id, {
      phone: pending.phone,
      role: "CAREGIVER",
    });
    const record = await mkRecord(me.id);
    const share = (expiresAt: Date) =>
      grantTourismConsent(db, me.id, c.id, {
        ...consent,
        recipientDoctorProfileId: doctor.profileId,
        recordIds: [record.id],
        expiresAt,
      });
    const live = await share(inDays(5));
    const revoked = await share(inDays(5));
    await revokeTourismConsent(db, me.id, revoked.id);
    const revokedAt = (
      await db.tourismConsentGrant.findUniqueOrThrow({
        where: { id: revoked.id },
      })
    ).revokedAt;
    // Their place on someone else's case.
    const elsewhere = await mkCase(patient.id);
    await join(patient.id, elsewhere.id, me);

    // Rights hold while the feature is off.
    await setSwitch("false");
    const exp = await processExportRequest(
      db,
      (await requestDataExport(db, me.id)).id,
    );
    const tourism = (exp.payload as Record<string, unknown>).tourism as {
      cases: {
        reference: string;
        summary: string;
        members: { name: string }[];
        consents: { id: string; revokedAt: string | null }[];
        events: { type: string }[];
      }[];
    };
    expect(tourism.cases.map((x) => x.reference)).toEqual([
      c.reference,
      closed.reference,
    ]);
    const first = tourism.cases[0]!;
    expect(first.summary).toBe(input.summary);
    expect(first.members.map((m) => m.name)).toEqual([`${SECRET} helper`]);
    expect(first.consents.map((g) => [g.id, g.revokedAt !== null])).toEqual([
      [live.id, false],
      [revoked.id, true],
    ]);
    const types = first.events.map((e) => e.type);
    expect(types).toContain("consent_granted");
    expect(types).not.toContain("coordinator_assigned");
    expect(types).not.toContain("member_invited");

    await processErasureRequest(
      db,
      (await requestDataErasure(db, me.id)).id,
      admin.id,
    );
    for (const id of [c.id, closed.id]) {
      expect(
        await db.tourismCase.findUniqueOrThrow({ where: { id } }),
      ).toMatchObject({
        status: "CANCELLED",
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
      });
    }
    const grants = await db.tourismConsentGrant.findMany({
      where: { patientUserId: me.id },
      include: { records: true },
    });
    expect(grants).toHaveLength(2);
    expect(grants.every((g) => g.revokedAt && g.records.length === 1)).toBe(
      true,
    );
    expect(grants.find((g) => g.id === revoked.id)!.revokedAt).toEqual(
      revokedAt,
    );
    const members = await db.tourismCaseMember.findMany({
      where: { caseId: { in: [c.id, elsewhere.id] } },
    });
    expect(members).toHaveLength(3);
    expect(members.every((m) => m.state === "REMOVED")).toBe(true);
    // Someone else's case is otherwise untouched.
    expect(
      await db.tourismCase.findUniqueOrThrow({ where: { id: elsewhere.id } }),
    ).toMatchObject({ status: "SUBMITTED", summary: input.summary });

    // Every event has its audit row, and neither says anything about anyone.
    const caseIds = [c.id, closed.id, elsewhere.id];
    const events = await db.tourismCaseEvent.findMany({
      where: { caseId: { in: caseIds } },
    });
    const audit = await db.auditLog.findMany({
      where: { entityType: "tourism_case", entityId: { in: caseIds } },
    });
    const line = (type: string, data: unknown) =>
      `${type} ${JSON.stringify(data, Object.keys(data as object).sort())}`;
    expect(events.length).toBeGreaterThan(12);
    expect(audit.map((a) => line(a.action, a.metadata)).sort()).toEqual(
      events.map((e) => line(`tourism_case.${e.type}`, e.data)).sort(),
    );
    const allowed = [
      "from",
      "to",
      "coordinatorUserId",
      "memberId",
      "role",
      "grantId",
    ];
    for (const e of events) {
      expect(allowed).toEqual(
        expect.arrayContaining(Object.keys(e.data as object)),
      );
    }
    const text = JSON.stringify([events, audit]);
    for (const word of [SECRET, "Chennai", "+91", "wheelchair", record.id]) {
      expect(text).not.toContain(word);
    }
  });

  it("leaves export and erasure as they were without tourism data", async () => {
    const plain = await mkUser("plain");
    const { payload } = await processExportRequest(
      db,
      (await requestDataExport(db, plain.id)).id,
    );
    expect(Object.keys(payload)).toEqual([
      "user",
      "appointments",
      "exportedAt",
    ]);
    const request = await requestDataErasure(db, plain.id);
    expect(await processErasureRequest(db, request.id)).toEqual({
      id: request.id,
      status: "COMPLETED",
    });
    expect(
      await db.user.findUniqueOrThrow({ where: { id: plain.id } }),
    ).toMatchObject({ name: "Erased User", phone: null, image: null });
    const audit = await db.auditLog.findMany({
      where: { actorId: plain.id },
      orderBy: { createdAt: "asc" },
    });
    expect(audit.map((a) => a.action)).toEqual([
      "privacy.erasure_requested",
      "privacy.erasure_completed",
    ]);
  });

  it("does not stand in the way of deleting an account or a clinic", async () => {
    const gone = await mkUser("gone");
    const coordinator = await mkUser("gonecoord", true);
    const owner = await mkUser("goneowner");
    const clinic = await mkClinic(owner.id);
    const record = await mkRecord(patient.id);
    const kept = await mkCase(patient.id);
    await assignTourismCoordinator(db, admin.id, kept.id, coordinator.id);
    await changeTourismCaseStatus(db, coordinator.id, kept.id, {
      to: "TRIAGE",
    });
    await join(patient.id, kept.id, gone);
    await grantTourismConsent(db, patient.id, kept.id, {
      ...consent,
      recipientClinicId: clinic.id,
      recordIds: [record.id],
      expiresAt: inDays(5),
    });
    const lost = await mkCase(gone.id);
    await db.clinic.delete({ where: { id: clinic.id } });
    await db.user.deleteMany({
      where: { id: { in: [gone.id, coordinator.id] } },
    });
    expect(
      await db.tourismCase.findUnique({ where: { id: lost.id } }),
    ).toBeNull();
    const after = await getTourismCase(db, admin.id, kept.id);
    expect(after.coordinatorUserId).toBeNull();
    expect(after.events.map((e) => e.type)).toEqual([
      "created",
      "coordinator_assigned",
      "status_changed",
      "member_invited",
      "member_accepted",
      "consent_granted",
    ]);
    expect(await listTourismConsents(db, patient.id, kept.id)).toEqual([]);
    expect(await listTourismMembers(db, admin.id, kept.id)).toEqual([]);
    await db.auditLog.deleteMany({ where: { entityId: lost.id } });
  });
});
