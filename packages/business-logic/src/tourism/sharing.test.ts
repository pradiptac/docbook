import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma as db, type PrismaClient } from "@docbook/database";
import {
  answerTourismInvite,
  assignTourismCoordinator,
  changeTourismCaseStatus,
  createTourismCase,
  getTourismCase,
  grantTourismConsent,
  hasTourismRecords,
  inviteTourismMember,
  listMyLiveTourismConsents,
  listTourismConsents,
  listTourismConsentStatus,
  listTourismRecordsForDoctor,
  listTourismShareableRecords,
  revokeTourismConsent,
  searchTourismRecipients,
  TOURISM_CONSENT_MAX_LIVE,
  TOURISM_CONSENT_TEXT_VERSION,
  tourismConsentEnd,
  tourismConsentPresets,
  type TourismConsentInput,
} from ".";
import { istDateString } from "../engagement/dates";
import {
  addHealthRecord,
  deleteHealthRecord,
  readHealthRecordFile,
} from "../engagement/health-record";
import { patientsOf } from "../engagement/quit-care";
import {
  processErasureRequest,
  processExportRequest,
  requestDataErasure,
  requestDataExport,
} from "../privacy/service";
import { logTourismOpening } from "./record-access";
import { testPdf } from "../storage/test-pdf";

/* Record sharing through readHealthRecordFile, on the real database and object
 * store. Everything made here carries this prefix and is removed. */
const run = `ts${Date.now().toString(36)}`;
/* This file's own switch: other files change the real setting while this runs. */
const tourismSwitch = vi.hoisted(() => ({ value: "false" }));
vi.mock("../settings/service", async (original) => {
  const real = await original<typeof import("../settings/service")>();
  return {
    ...real,
    getSystemSetting: async (...args: Parameters<typeof real.getSystemSetting>) => {
      if (args[1] !== "tourism.enabled") return real.getSystemSetting(...args);
      void args[0].systemSetting; // Still counts as a look at the settings.
      return { value: tourismSwitch.value, source: "database" as const };
    },
  };
});
/** Words that must never reach the timeline, the audit log or staff. */
const SECRET = "Qwzliver";
const FILE = testPdf(run);
const OPENED = "opened";
const DENIED = "404 NOT_FOUND Record not found.";

const userIds: string[] = [];
const recordIds: string[] = [];
let clinicId = "";

type Doctor = { id: string; profileId: string };
let patient = "";
let admin = "";
let coordinator = "";
let helper = "";
let clinicOwner = "";
let clinicStaff = "";
let doctor: Doctor;
let other: Doctor;
let clinicDoctor: Doctor;
let associationId = "";
const phone = `+91${6_000_000_000 + Math.floor(Math.random() * 3_000_000_000)}`;

async function mkUser(label: string, extra: object = {}) {
  const id = `${randomUUID().slice(0, 8)}_${run}_${label}`;
  await db.user.create({
    data: { id, name: `${run} ${label}`, email: `${id}@example.com`.toLowerCase(), ...extra },
  });
  userIds.push(id);
  return id;
}

async function mkDoctor(label: string): Promise<Doctor> {
  const id = await mkUser(label);
  const profile = await db.doctorProfile.create({
    data: { userId: id, slug: id, verificationStatus: "APPROVED", displayName: `Dr ${run} ${label}` },
  });
  return { id, profileId: profile.id };
}

async function mkRecord(ownerUserId: string) {
  const r = await addHealthRecord(db, ownerUserId, {
    body: FILE,
    fileName: "a.pdf",
    title: `${SECRET} biopsy`,
    kind: "scan",
  });
  recordIds.push(r.id);
  await db.healthRecord.update({ where: { id: r.id }, data: { sharedWithDoctors: false } });
  return r.id;
}

async function mkCase(patientUserId: string) {
  await db.tourismCase.updateMany({
    where: { patientUserId, status: { notIn: ["CLOSED", "CANCELLED"] } },
    data: { status: "CANCELLED", closedAt: new Date() },
  });
  return createTourismCase(db, patientUserId, {
    treatmentInterest: `${SECRET} transplant`,
    destinationCity: "Chennai",
    summary: `${SECRET} since spring`,
    contactPhone: "+971501234567",
  });
}

async function setSwitch(value: string) {
  tourismSwitch.value = value;
}

async function open(
  viewer: string,
  recordId: string,
  options?: { impersonated?: boolean },
  client: PrismaClient = db,
) {
  try {
    const file = await readHealthRecordFile(client, viewer, recordId, options);
    return file.body.equals(FILE) ? OPENED : "wrong bytes";
  } catch (e) {
    const { status, code, message } = e as Record<string, string>;
    return `${status} ${code} ${message}`;
  }
}

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000);
const input = (ids: string[], to: Partial<TourismConsentInput> = {}): TourismConsentInput => ({
  recipientDoctorProfileId: doctor.profileId,
  purpose: "treatment_options",
  recordIds: ids,
  expiresAt: inDays(10),
  textVersion: TOURISM_CONSENT_TEXT_VERSION,
  textLanguage: "en",
  ...to,
});
const toClinic = () => ({ recipientDoctorProfileId: null, recipientClinicId: clinicId });

/** One listed record, one that is not, and a running consent for the doctor or the clinic. */
async function setup(to: Partial<TourismConsentInput> = {}, owner = patient) {
  const c = await mkCase(owner);
  const [listed, unlisted] = [await mkRecord(owner), await mkRecord(owner)];
  const grant = await grantTourismConsent(db, owner, c.id, input([listed], to));
  return { c, listed, unlisted, grant };
}

const openings = (caseId: string) =>
  Promise.all([
    db.tourismCaseEvent.findMany({ where: { caseId, type: "record_opened" } }),
    db.auditLog.findMany({ where: { entityId: caseId, action: "tourism_case.record_opened" } }),
  ]);

/** The same client, with some calls replaced, inside transactions too. */
function patched(changes: Record<string, object>): PrismaClient {
  const wrap = <T extends object>(target: T): T =>
    new Proxy(target, {
      get(obj, key) {
        const value = Reflect.get(obj, key);
        if (typeof key === "string" && changes[key]) {
          return new Proxy(value as object, { get: (m, op) => Reflect.get(changes[key]!, op) ?? Reflect.get(m, op) });
        }
        if (key === "$transaction") {
          return (fn: (tx: object) => Promise<unknown>) => db.$transaction((tx) => fn(wrap(tx)));
        }
        return typeof value === "function" ? value.bind(obj) : value;
      },
    });
  return wrap(db);
}

beforeAll(async () => {
  patient = await mkUser("patient");
  admin = await mkUser("admin", { roles: { create: { role: "SUPER_ADMIN" } } });
  coordinator = await mkUser("coordinator", { roles: { create: { role: "TOURISM_COORDINATOR" } } });
  helper = await mkUser("helper", { phone, phoneVerifiedAt: new Date() });
  clinicOwner = await mkUser("clinicowner");
  clinicStaff = await mkUser("clinicstaff");
  doctor = await mkDoctor("Rao");
  other = await mkDoctor("Sen");
  clinicDoctor = await mkDoctor("Iyer");
  const clinic = await db.clinic.create({
    data: {
      name: `${run} Hospital`,
      slug: `${run}-hospital`,
      verificationStatus: "APPROVED",
      memberships: {
        create: [
          { userId: clinicOwner, role: "OWNER" },
          { userId: clinicStaff, role: "STAFF" },
        ],
      },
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
  clinicId = clinic.id;
  const link = await db.clinicDoctorAssociation.create({
    data: {
      clinicId,
      clinicBranchId: clinic.branches[0]!.id,
      doctorProfileId: clinicDoctor.profileId,
      status: "ACTIVE",
    },
  });
  associationId = link.id;
});

beforeEach(() => setSwitch("true"));
afterEach(() => vi.restoreAllMocks());

afterAll(async () => {
  for (const id of recordIds) {
    const r = await db.healthRecord.findUnique({ where: { id }, select: { ownerUserId: true } });
    if (r) await deleteHealthRecord(db, r.ownerUserId, id);
  }
  const cases = await db.tourismCase.findMany({ where: { patientUserId: { in: userIds } }, select: { id: true } });
  const requests = await db.privacyRequest.findMany({ where: { userId: { in: userIds } }, select: { id: true } });
  await db.auditLog.deleteMany({ where: { entityId: { in: [...cases, ...requests].map((r) => r.id) } } });
  await db.privacyRequest.deleteMany({ where: { userId: { in: userIds } } });
  await db.clinic.deleteMany({ where: { id: clinicId } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("opening a shared file", () => {
  it("gives the named doctor the listed file and nothing else about the patient", async () => {
    const { listed, unlisted } = await setup();
    expect(await open(doctor.id, listed)).toBe(OPENED);
    expect(await open(doctor.id, unlisted)).toBe(DENIED);
    expect(await open(other.id, listed)).toBe(DENIED);
    expect(await open(doctor.id, "missing")).toBe(DENIED);
    // Not a patient of theirs: no lists, chat, prescriptions or notes follow from it.
    expect((await patientsOf(db, [doctor.profileId], new Date())).size).toBe(0);
  });

  it("gives an admin signed in as the doctor nothing, and does not say the doctor opened it", async () => {
    const { c, listed } = await setup();
    expect(await open(doctor.id, listed, { impersonated: true })).toBe(DENIED);
    expect(await openings(c.id)).toEqual([[], []]);
    // The owner's own way in does not change.
    expect(await open(patient, listed, { impersonated: true })).toBe(OPENED);
  });

  it("reaches a clinic's verified active doctors only", async () => {
    const { c, listed } = await setup(toClinic());
    await assignTourismCoordinator(db, admin, c.id, coordinator);
    await inviteTourismMember(db, patient, c.id, { phone, role: "CAREGIVER", seesDocuments: true });
    const member = await db.tourismCaseMember.findUniqueOrThrow({
      where: { caseId_userId: { caseId: c.id, userId: helper } },
    });
    await answerTourismInvite(db, helper, member.id, "accept");
    expect(await open(clinicDoctor.id, listed)).toBe(OPENED);
    for (const viewer of [clinicOwner, clinicStaff, coordinator, admin, helper, doctor.id]) {
      expect(await open(viewer, listed), viewer).toBe(DENIED);
    }
    for (const status of ["INVITED", "SUSPENDED", "ENDED"] as const) {
      await db.clinicDoctorAssociation.update({ where: { id: associationId }, data: { status } });
      expect(await open(clinicDoctor.id, listed), status).toBe(DENIED);
    }
    await db.clinicDoctorAssociation.update({ where: { id: associationId }, data: { status: "ACTIVE" } });
    await db.clinic.update({ where: { id: clinicId }, data: { verificationStatus: "SUSPENDED" } });
    expect(await open(clinicDoctor.id, listed)).toBe(DENIED);
    await db.clinic.update({ where: { id: clinicId }, data: { verificationStatus: "APPROVED" } });
    expect(await open(clinicDoctor.id, listed)).toBe(OPENED);
  });

  it("ends with each condition by itself", async () => {
    const ways: Record<string, (s: Awaited<ReturnType<typeof setup>>) => Promise<unknown>> = {
      revoked: ({ grant }) => revokeTourismConsent(db, patient, grant.id),
      expired: ({ grant }) =>
        db.tourismConsentGrant.update({ where: { id: grant.id }, data: { expiresAt: new Date(Date.now() - 1) } }),
      cancelled: ({ c }) => changeTourismCaseStatus(db, patient, c.id, { to: "CANCELLED" }),
      closed: ({ c }) => db.tourismCase.update({ where: { id: c.id }, data: { status: "CLOSED" } }),
      "switch off": () => setSwitch("false"),
      "doctor not verified": () =>
        db.doctorProfile.update({ where: { id: doctor.profileId }, data: { verificationStatus: "SUSPENDED" } }),
      "record of someone else": ({ listed }) =>
        db.healthRecord.update({ where: { id: listed }, data: { ownerUserId: other.id } }),
      "record deleted": ({ listed }) => deleteHealthRecord(db, patient, listed),
    };
    for (const [way, end] of Object.entries(ways)) {
      const s = await setup();
      expect(await open(doctor.id, s.listed), way).toBe(OPENED);
      expect(await hasTourismRecords(db, doctor.id), way).toBe(true);
      await end(s);
      expect(await open(doctor.id, s.listed), way).toBe(DENIED);
      const page = await listTourismRecordsForDoctor(db, doctor.id);
      expect(page.map((g) => g.id), way).not.toContain(s.grant.id);
      await setSwitch("true");
      await db.doctorProfile.update({ where: { id: doctor.profileId }, data: { verificationStatus: "APPROVED" } });
    }
  }, 30_000);

  it("ends at once when the patient is erased", async () => {
    const leaver = await mkUser("leaver");
    const { c, listed } = await setup({}, leaver);
    expect(await open(doctor.id, listed)).toBe(OPENED);
    const { payload } = await processExportRequest(db, (await requestDataExport(db, leaver)).id);
    const [trip] = (payload as unknown as { tourism: { cases: Record<string, object[]>[] } }).tourism.cases;
    expect(trip!.consents).toMatchObject([{ records: [{ id: listed, title: `${SECRET} biopsy` }] }]);
    expect(trip!.events).toContainEqual(
      expect.objectContaining({ type: "record_opened", openedBy: `Dr ${run} Rao`, byYou: false }),
    );
    await processErasureRequest(db, (await requestDataErasure(db, leaver)).id, admin);
    expect(await open(doctor.id, listed)).toBe(DENIED);
    expect(await listTourismRecordsForDoctor(db, doctor.id)).toEqual([]);
    expect(await listMyLiveTourismConsents(db, leaver)).toEqual([]);
    expect((await openings(c.id))[0]).toHaveLength(1);
  });
});

describe("the record of openings", () => {
  it("is written once per doctor, record and day, with ids only", async () => {
    const { c, listed, grant } = await setup();
    await Promise.all([1, 2, 3].map(() => open(doctor.id, listed)));
    expect(await open(doctor.id, listed)).toBe(OPENED);
    let [events, audit] = await openings(c.id);
    expect([events.length, audit.length]).toEqual([1, 1]);
    expect(events[0]).toMatchObject({
      actorUserId: doctor.id,
      visibility: "PATIENT",
      data: { grantId: grant.id, recordId: listed },
    });
    expect(audit[0]).toMatchObject({ actorId: doctor.id, metadata: { grantId: grant.id, recordId: listed } });
    expect(JSON.stringify([events, audit])).not.toContain(SECRET);

    // The next day counts again.
    expect(await logTourismOpening(db, doctor.id, listed, inDays(1))).toBe(true);
    [events, audit] = await openings(c.id);
    expect([events.length, audit.length]).toEqual([2, 2]);

    // The patient sees who; the coordinator does not see that anything was opened.
    const mine = await getTourismCase(db, patient, c.id);
    expect(mine.events.filter((e) => e.type === "record_opened").map((e) => e.doctorName)).toEqual([
      `Dr ${run} Rao`,
      `Dr ${run} Rao`,
    ]);
    const [shown] = await listTourismConsents(db, patient, c.id);
    expect(shown!.openings).toHaveLength(2);
    expect(shown!.openings[0]).toMatchObject({ recordId: listed, doctorName: `Dr ${run} Rao` });
    const desk = await getTourismCase(db, admin, c.id);
    expect(desk.events.map((e) => e.type)).toContain("consent_granted");
    expect(JSON.stringify(desk)).not.toContain(listed);
  });

  it("must be written, or the file stays closed", async () => {
    const { c, listed } = await setup();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fail = () => Promise.reject(new Error("disk full"));
    for (const table of ["auditLog", "tourismCaseEvent"]) {
      const broken = patched({ [table]: { create: fail, createMany: fail } });
      expect(await open(doctor.id, listed, {}, broken), table).toBe(DENIED);
      // Only this path depends on it.
      expect(await open(patient, listed, {}, broken), table).toBe(OPENED);
    }
    expect(await openings(c.id)).toEqual([[], []]);

    const noCheck = patched({ tourismConsentGrant: { findFirst: fail } });
    expect(await open(doctor.id, listed, {}, noCheck)).toBe(DENIED);
    expect(await open(patient, listed, {}, noCheck)).toBe(OPENED);
    expect(log).toHaveBeenCalledTimes(3);
    expect(await open(doctor.id, listed)).toBe(OPENED);
  });

  it("is not written, and the file not opened, when a withdrawal comes first", async () => {
    const { c, listed, grant } = await setup();
    let opening: Promise<string> | undefined;
    await db.$transaction(async (tx) => {
      await tx.tourismConsentGrant.update({
        where: { id: grant.id },
        data: { revokedAt: new Date(), revokedByUserId: patient },
      });
      // Starts before the withdrawal is saved, so its first check still says yes.
      opening = open(doctor.id, listed);
      const first = await Promise.race([opening, new Promise((r) => setTimeout(r, 400, "waiting"))]);
      expect(first).toBe("waiting");
    });
    expect(await opening).toBe(DENIED);
    expect(await openings(c.id)).toEqual([[], []]);
  });

  it("agrees with the answer when both happen at once", async () => {
    for (let i = 0; i < 6; i++) {
      const { c, listed, grant } = await setup();
      const [answer] = await Promise.all([open(doctor.id, listed), revokeTourismConsent(db, patient, grant.id)]);
      const [events, audit] = await openings(c.id);
      const n = answer === OPENED ? 1 : 0;
      expect([answer === OPENED || answer === DENIED, events.length, audit.length]).toEqual([true, n, n]);
      expect(await open(doctor.id, listed)).toBe(DENIED);
    }
  });
});

describe("sharing", () => {
  it("is for the patient only, and staff see how many records but never which", async () => {
    const { c, listed, grant } = await setup();
    await assignTourismCoordinator(db, admin, c.id, coordinator);
    await inviteTourismMember(db, patient, c.id, { phone, role: "CAREGIVER", seesDocuments: true });
    const member = await db.tourismCaseMember.findUniqueOrThrow({
      where: { caseId_userId: { caseId: c.id, userId: helper } },
    });
    await answerTourismInvite(db, helper, member.id, "accept");
    const forbidden = { code: "FORBIDDEN", status: 403 };
    const missing = { code: "NOT_FOUND", status: 404 };
    for (const who of [helper, coordinator, admin]) {
      await expect(grantTourismConsent(db, who, c.id, input([listed]))).rejects.toMatchObject(forbidden);
      await expect(listTourismConsents(db, who, c.id)).rejects.toMatchObject(forbidden);
      await expect(revokeTourismConsent(db, who, grant.id)).rejects.toMatchObject(missing);
      expect(await listMyLiveTourismConsents(db, who)).toEqual([]);
      expect(await listTourismRecordsForDoctor(db, who)).toEqual([]);
      expect(await hasTourismRecords(db, who)).toBe(false);
    }
    for (const who of [helper, patient]) {
      await expect(listTourismConsentStatus(db, who, c.id)).rejects.toMatchObject(forbidden);
    }
    const helperView = await getTourismCase(db, helper, c.id);
    expect(helperView.events.map((e) => e.type)).toEqual(["created"]);
    expect(await listTourismConsentStatus(db, coordinator, c.id)).toEqual([
      {
        id: grant.id,
        recipientKind: "doctor",
        recipientName: `Dr ${run} Rao`,
        purpose: "treatment_options",
        recordCount: 1,
        state: "active",
        expiresAt: grant.expiresAt,
      },
    ]);
  });

  it("shows the doctor the shared records and nothing about the trip", async () => {
    const { c, listed, grant } = await setup();
    const viaClinic = await grantTourismConsent(db, patient, c.id, input([listed], toClinic()));
    const mine = await listTourismRecordsForDoctor(db, doctor.id);
    expect(mine).toEqual([
      {
        id: grant.id,
        patientName: `${run} patient`,
        purpose: "treatment_options",
        expiresAt: grant.expiresAt,
        viaClinic: null,
        records: [
          {
            id: listed,
            title: `${SECRET} biopsy`,
            kind: "scan",
            recordDate: istDateString(),
            url: `/api/v1/me/health-records/${listed}`,
          },
        ],
      },
    ]);
    expect(await listTourismRecordsForDoctor(db, clinicDoctor.id)).toMatchObject([
      { id: viaClinic.id, viaClinic: `${run} Hospital` },
    ]);
    for (const who of [other.id, clinicOwner, clinicStaff]) {
      expect(await listTourismRecordsForDoctor(db, who)).toEqual([]);
    }
  });

  it("tells the doctors in the inbox, without names, records or purpose", async () => {
    await db.inAppNotification.deleteMany({ where: { userId: { in: userIds } } });
    const { c, listed } = await setup();
    await grantTourismConsent(db, patient, c.id, input([listed], toClinic()));
    const items = await db.inAppNotification.findMany({ where: { userId: { in: userIds }, href: { not: "/admin/privacy-requests" } } });
    expect(items.map((i) => [i.userId, i.href]).sort()).toEqual(
      [doctor.id, clinicDoctor.id].map((id) => [id, "/doctor/shared-records"]).sort(),
    );
    expect(JSON.stringify(items.map((i) => [i.title, i.body]))).not.toMatch(new RegExp(`${SECRET}|${run}|MT-|option`));
  });

  it("keeps to the words, the records and the limits the server knows", async () => {
    const c = await mkCase(patient);
    const mine = await mkRecord(patient);
    const profile = await db.patientProfile.create({ data: { userId: patient } });
    const mkMember = (relationship: "SELF" | "PARENT") =>
      db.patientFamilyMember.create({ data: { patientProfileId: profile.id, fullName: relationship, relationship } });
    const [self, mother] = [await mkMember("SELF"), await mkMember("PARENT")];
    const [asSelf, hers] = [await mkRecord(patient), await mkRecord(patient)];
    await db.healthRecord.update({ where: { id: asSelf }, data: { familyMemberId: self.id } });
    await db.healthRecord.update({ where: { id: hers }, data: { familyMemberId: mother.id } });

    const offered = (await listTourismShareableRecords(db, patient)).map((r) => r.id);
    expect(offered).toEqual(expect.arrayContaining([mine, asSelf]));
    expect(offered).not.toContain(hers);

    const demo = await mkDoctor("Demo");
    await db.doctorProfile.update({ where: { id: demo.profileId }, data: { isDemo: true } });
    const share = (ids: string[], to: Partial<TourismConsentInput> = {}) =>
      grantTourismConsent(db, patient, c.id, input(ids, to));
    const bad = { code: "VALIDATION_ERROR" };
    await expect(share([hers])).rejects.toMatchObject(bad);
    await expect(share([mine], { recipientDoctorProfileId: demo.profileId })).rejects.toMatchObject(bad);
    await expect(share([mine], { textVersion: "I agree to everything" })).rejects.toMatchObject({ code: "INVALID_STATE" });
    await expect(share([mine], { expiresAt: tourismConsentEnd(istDateString(new Date(), 181)) })).rejects.toMatchObject(bad);
    await expect(share([mine], { expiresAt: tourismConsentEnd(istDateString(new Date(), -1)) })).rejects.toMatchObject(bad);
    expect(() => tourismConsentEnd("2027-02-30")).toThrow("Choose an end date.");

    // The longest choice on the form works, to the last moment of that day in India.
    const longest = tourismConsentPresets().at(-1)!;
    const first = await share([mine], { expiresAt: tourismConsentEnd(longest.until) });
    expect(first.expiresAt).toBe(new Date(+new Date(`${longest.until}T00:00:00+05:30`) + 86_400_000 - 1).toISOString());
    expect(first).toMatchObject({ textVersion: TOURISM_CONSENT_TEXT_VERSION, textLanguage: "en", state: "active" });
    await expect(share([mine])).rejects.toMatchObject({ code: "ALREADY_SHARED" });

    const extra: string[] = [];
    while (extra.length < TOURISM_CONSENT_MAX_LIVE) extra.push(await mkRecord(patient));
    for (const id of extra.slice(0, TOURISM_CONSENT_MAX_LIVE - 2)) await share([id]);
    // One place left, two at once.
    const both = await Promise.allSettled(extra.slice(-2).map((id) => share([id])));
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(both.find((r) => r.status === "rejected")).toMatchObject({ reason: { code: "LIMIT_REACHED" } });
    await revokeTourismConsent(db, patient, first.id);
    await share([mine]);
  }, 30_000);

  it("lets the patient see and stop it with the switch off or the case closed", async () => {
    const owner = await mkUser("closer");
    const { c, listed, grant } = await setup({}, owner);
    expect(await listMyLiveTourismConsents(db, owner)).toMatchObject([{ id: grant.id, state: "active" }]);
    await changeTourismCaseStatus(db, owner, c.id, { to: "CANCELLED" });
    await setSwitch("false");
    expect(await listMyLiveTourismConsents(db, owner)).toMatchObject([
      { id: grant.id, state: "on_hold", records: [{ id: listed }] },
    ]);
    await revokeTourismConsent(db, owner, grant.id);
    expect(await listMyLiveTourismConsents(db, owner)).toEqual([]);
  });

  it("finds verified recipients only", async () => {
    const names = async (kind: "doctor" | "clinic", q: string) =>
      (await searchTourismRecipients(db, patient, kind, q)).map((r) => r.name);
    expect(await names("doctor", `Dr ${run} Ra`)).toEqual([`Dr ${run} Rao`]);
    expect(await names("doctor", "R")).toEqual([]);
    expect(await names("doctor", `${run} Demo`)).toEqual([]);
    expect(await searchTourismRecipients(db, patient, "clinic", run)).toEqual([
      { kind: "clinic", id: clinicId, name: `${run} Hospital`, speciality: null, city: "Chennai", doctors: 1 },
    ]);
    await db.doctorProfile.update({ where: { id: other.profileId }, data: { verificationStatus: "PENDING" } });
    expect(await names("doctor", `${run} Sen`)).toEqual([]);
  });
});
