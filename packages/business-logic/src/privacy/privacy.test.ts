import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma as db } from "@docbook/database";
import { ERASURE_BLOCKERS, erasureBlockers } from "./blockers";
import {
  declinePrivacyRequestAsAdmin,
  erasePrivacyRequest,
  listPrivacyRequestsForAdmin,
  preparePrivacyExport,
} from "./admin";
import {
  clearExpiredDataCopies,
  listPrivacyRequests,
  processErasureRequest,
  readDataCopy,
  requestDataErasure,
  requestDataExport,
} from "./service";

/* Real database, only people made here. */
const run = `pv${Date.now().toString(36)}`;
const DAY = 24 * 60 * 60 * 1000;
const phoneBase = 6_000_000_000 + Math.floor(Math.random() * 3_000_000_000);
const userIds: string[] = [];
const startedAt = new Date();
let admin: string;

async function mkUser(label: string, role?: "SUPER_ADMIN" | "DOCTOR") {
  // The same first eight characters for all: short placeholders would collide.
  const id = `${run.slice(0, 8)}_${randomUUID()}`;
  const phone = `+91${phoneBase + userIds.length}`;
  await db.user.create({
    data: {
      id,
      name: `${label} ${run}`,
      email: `${id}@example.com`,
      phone,
      emailVerified: true,
      phoneVerifiedAt: new Date(),
      ...(role ? { roles: { create: { role } } } : {}),
    },
  });
  userIds.push(id);
  return id;
}
const erase = async (userId: string, by = admin) =>
  erasePrivacyRequest(db, by, (await requestDataErasure(db, userId)).id);

beforeAll(async () => {
  admin = await mkUser("admin", "SUPER_ADMIN");
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await db.privacyRequest.deleteMany({ where: { userId: { in: userIds } } });
  // A request tells every Super Admin, those of this database too.
  await db.inAppNotification.deleteMany({
    where: {
      href: "/admin/privacy-requests",
      createdAt: { gte: startedAt },
    },
  });
  await db.doctorProfile.deleteMany({ where: { userId: { in: userIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("a copy of my data", () => {
  it("is prepared by an admin and read by its owner only, for seven days", async () => {
    const me = await mkUser("copy");
    const other = await mkUser("other");
    await db.healthRecord.create({
      data: {
        ownerUserId: me,
        kind: "REPORT",
        title: "Blood test",
        recordDate: new Date(),
        objectKey: "private/key",
        contentType: "application/pdf",
        sizeBytes: 10,
        source: "PATIENT",
      },
    });
    const { id } = await requestDataExport(db, me);
    // Asked twice: still one request.
    expect((await requestDataExport(db, me)).id).toBe(id);
    // Not an exact count: other test files run at the same time and their
    // requests are told to this admin too.
    expect(
      await db.inAppNotification.count({
        where: { userId: admin, href: "/admin/privacy-requests" },
      }),
    ).toBeGreaterThan(0);
    await expect(readDataCopy(db, me, id)).rejects.toMatchObject({
      status: 404,
    });
    await expect(preparePrivacyExport(db, other, id)).rejects.toMatchObject({
      status: 403,
    });

    // The admin learns that it is done, not what is in it.
    expect(await preparePrivacyExport(db, admin, id)).toEqual({
      id,
      status: "COMPLETED",
    });
    await expect(preparePrivacyExport(db, admin, id)).rejects.toMatchObject({
      status: 409,
    });
    expect(
      JSON.stringify(await listPrivacyRequestsForAdmin(db, admin)),
    ).not.toContain("Blood test");
    expect(
      await db.inAppNotification.findFirst({ where: { userId: me } }),
    ).toMatchObject({
      title: "Your data copy is ready",
      href: "/patient/privacy",
    });

    const copy = JSON.stringify(await readDataCopy(db, me, id));
    expect(copy).toContain("Blood test");
    expect(copy).not.toContain("private/key");
    await expect(readDataCopy(db, other, id)).rejects.toMatchObject({
      status: 404,
    });

    const [row] = await listPrivacyRequests(db, me);
    expect(
      Date.parse(row!.availableUntil!) - Date.parse(row!.completedAt!),
    ).toBe(7 * DAY);
    const later = new Date(Date.now() + 7 * DAY + 1000);
    await expect(readDataCopy(db, me, id, later)).rejects.toMatchObject({
      status: 404,
    });
    expect((await listPrivacyRequests(db, me, later))[0]!.availableUntil).toBe(
      null,
    );

    // The sweep clears it, and only when its time is over.
    await clearExpiredDataCopies(db);
    expect(await readDataCopy(db, me, id)).toBeTruthy();
    await db.privacyRequest.update({
      where: { id },
      data: { completedAt: new Date(Date.now() - 8 * DAY) },
    });
    expect(await clearExpiredDataCopies(db)).toBeGreaterThanOrEqual(1);
    expect(
      await db.privacyRequest.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({ payload: null, status: "COMPLETED" });
  });
});

describe("declining", () => {
  const why = "We could not confirm that this account is yours.";

  it("closes the request with a reason only its owner and the admins read, and lets them ask again", async () => {
    const me = await mkUser("declined");
    const other = await mkUser("reader");
    for (const ask of [requestDataExport, requestDataErasure]) {
      const { id } = await ask(db, me);
      await expect(
        declinePrivacyRequestAsAdmin(db, other, id, why),
      ).rejects.toMatchObject({ status: 403 });
      await declinePrivacyRequestAsAdmin(db, admin, id, why);
      expect((await listPrivacyRequests(db, me))[0]).toMatchObject({
        id,
        status: "REJECTED",
        declineReason: why,
        availableUntil: null,
      });
      await expect(readDataCopy(db, me, id)).rejects.toMatchObject({
        status: 404,
      });
      // Closed is closed: not declined twice, prepared or erased afterwards.
      await expect(
        declinePrivacyRequestAsAdmin(db, admin, id, why),
      ).rejects.toMatchObject({ status: 409 });
      await expect(
        id && ask === requestDataExport
          ? preparePrivacyExport(db, admin, id)
          : erasePrivacyRequest(db, admin, id),
      ).rejects.toMatchObject({ status: 409 });
      expect((await ask(db, me)).id).not.toBe(id);
      const audit = await db.auditLog.findMany({
        where: { entityId: id, action: "privacy.request_declined" },
      });
      expect(audit).toHaveLength(1);
      expect(JSON.stringify(audit)).not.toContain(why);
    }
    const notices = await db.inAppNotification.findMany({
      where: { userId: me },
    });
    expect(notices).toHaveLength(2);
    expect(JSON.stringify(notices)).not.toContain(why);
    const { recent } = await listPrivacyRequestsForAdmin(db, admin);
    expect(
      recent.filter((r) => r.person?.id === me).map((r) => r.declineReason),
    ).toEqual([why, why]);
    expect(await listPrivacyRequests(db, other)).toEqual([]);
  });

  it("keeps the reason past the week, and removes it with the account", async () => {
    const me = await mkUser("kept");
    const { id } = await requestDataExport(db, me);
    await declinePrivacyRequestAsAdmin(db, admin, id, why);
    // Only this row is old, so the sweep leaves other copies alone.
    await db.privacyRequest.update({
      where: { id },
      data: { completedAt: new Date(Date.now() - 30 * DAY) },
    });
    await clearExpiredDataCopies(db);
    expect((await listPrivacyRequests(db, me))[0]?.declineReason).toBe(why);
    await erase(me);
    const rows = await db.privacyRequest.findMany({ where: { userId: me } });
    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain(why);
  });
});

describe("erasing", () => {
  it("removes who the person is and every way in, and keeps the medical rows", async () => {
    const me = await mkUser("leaving");
    const before = await db.user.findUniqueOrThrow({ where: { id: me } });
    const helper = await mkUser("helper");
    await db.userRole.create({
      data: { userId: me, role: "TOURISM_COORDINATOR" },
    });
    await db.session.create({
      data: {
        id: randomUUID(),
        token: randomUUID(),
        userId: me,
        expiresAt: new Date(Date.now() + DAY),
        updatedAt: new Date(),
      },
    });
    await db.account.create({
      data: {
        id: randomUUID(),
        accountId: me,
        providerId: "credential",
        userId: me,
        password: "hash",
        updatedAt: new Date(),
      },
    });
    await db.userDevice.create({
      data: { userId: me, token: randomUUID(), platform: "android" },
    });
    await db.outboundMessage.create({
      data: {
        userId: null,
        channel: "sms",
        to: before.phone!,
        template: "t",
        params: {},
        provider: "log",
        status: "SENT",
      },
    });
    const profile = await db.patientProfile.create({
      data: { userId: me, abhaNumber: "91-0000-0000-0000" },
    });
    await db.patientFamilyMember.create({
      data: {
        patientProfileId: profile.id,
        fullName: "Little One",
        relationship: "CHILD",
        dateOfBirth: new Date("2020-01-01"),
      },
    });
    await db.caregiverLink.create({
      data: {
        caregiverUserId: helper,
        patientUserId: me,
        relation: "CHILD",
        status: "ACTIVE",
      },
    });
    await db.healthRecord.create({
      data: {
        ownerUserId: me,
        kind: "REPORT",
        title: "Kept report",
        recordDate: new Date(),
        objectKey: "k",
        contentType: "application/pdf",
        sizeBytes: 1,
        source: "PATIENT",
      },
    });
    const copy = await requestDataExport(db, me);
    await preparePrivacyExport(db, admin, copy.id);
    const waiting = await requestDataExport(db, me);

    expect((await erase(me)).status).toBe("COMPLETED");

    expect(
      await db.user.findUniqueOrThrow({
        where: { id: me },
        include: {
          roles: true,
          sessions: true,
          accounts: true,
          patientProfile: { include: { familyMembers: true } },
        },
      }),
    ).toMatchObject({
      name: "Erased User",
      email: `erased_${me}@erased.invalid`,
      emailVerified: false,
      phone: null,
      phoneVerifiedAt: null,
      image: null,
      roles: [],
      sessions: [],
      accounts: [],
      patientProfile: {
        abhaNumber: null,
        familyMembers: [{ fullName: "Erased", dateOfBirth: null }],
      },
    });
    const gone = await Promise.all([
      db.userDevice.count({ where: { userId: me } }),
      db.inAppNotification.count({ where: { userId: me } }),
      db.outboundMessage.count({ where: { to: before.phone! } }),
      db.caregiverLink.count({ where: { patientUserId: me, endedAt: null } }),
    ]);
    expect(gone).toEqual([0, 0, 0, 0]);
    expect(await db.healthRecord.count({ where: { ownerUserId: me } })).toBe(1);
    // Copies made earlier are cleared, one not yet made will not be.
    expect(
      await db.privacyRequest.findMany({
        where: { id: { in: [copy.id, waiting.id] } },
        orderBy: { createdAt: "asc" },
        select: { status: true, payload: true },
      }),
    ).toEqual([
      { status: "COMPLETED", payload: null },
      { status: "REJECTED", payload: null },
    ]);
    // Their number and address are free for a new account.
    const again = await db.user.create({
      data: {
        id: randomUUID(),
        name: "New",
        email: before.email,
        phone: before.phone,
      },
    });
    userIds.push(again.id);
  });

  it("does not collide for ids that begin the same, and runs once", async () => {
    const [a, b] = [await mkUser("a"), await mkUser("b")];
    expect(a.slice(0, 8)).toBe(b.slice(0, 8));
    await erase(a);
    await erase(b);
    const { id } = await requestDataErasure(db, await mkUser("c"));
    await Promise.all([1, 2].map(() => erasePrivacyRequest(db, admin, id)));
    expect(
      await db.auditLog.count({
        where: { entityId: id, action: "privacy.erasure_completed" },
      }),
    ).toBe(1);
  });

  it("refuses the admin themselves, other Super Admins and people with duties", async () => {
    await expect(erase(admin)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining(ERASURE_BLOCKERS.self),
    });
    const second = await mkUser("second", "SUPER_ADMIN");
    await expect(erase(second)).rejects.toMatchObject({
      message: ERASURE_BLOCKERS.superAdmin,
    });
    const doctor = await mkUser("doctor", "DOCTOR");
    await db.doctorProfile.create({
      data: { userId: doctor, slug: `${run}-doctor` },
    });
    await expect(erase(doctor)).rejects.toMatchObject({
      code: "ERASURE_BLOCKED",
      message: ERASURE_BLOCKERS.doctor,
    });
    const desk = await mkUser("desk");
    const patient = await mkUser("patient");
    await db.tourismCase.create({
      data: {
        reference: `T-${run}`,
        patientUserId: patient,
        coordinatorUserId: desk,
      },
    });
    expect(await erasureBlockers(db, desk, admin)).toEqual(["coordinator"]);

    // Refused means that nothing at all was changed.
    expect(
      await db.user.findUniqueOrThrow({ where: { id: doctor } }),
    ).toMatchObject({ name: `doctor ${run}` });
    const { open } = await listPrivacyRequestsForAdmin(
      db,
      admin,
      new Date(Date.now() + 8 * DAY),
    );
    expect(open.find((r) => r.person?.id === doctor)).toMatchObject({
      type: "ERASURE",
      status: "PENDING",
      ageDays: 8,
      late: true,
      blockers: [ERASURE_BLOCKERS.doctor],
    });
  });

  it("is for Super Admins only", async () => {
    const me = await mkUser("plain");
    const { id } = await requestDataErasure(db, me);
    await expect(erasePrivacyRequest(db, me, id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(listPrivacyRequestsForAdmin(db, me)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      processErasureRequest(db, (await requestDataExport(db, me)).id, admin),
    ).rejects.toMatchObject({ status: 404 });
  });
});
