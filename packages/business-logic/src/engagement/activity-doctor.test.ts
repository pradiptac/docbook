import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma as db } from "@docbook/database";
import { activityView } from "./activity";
import {
  activityDoctors,
  activityForVisit,
  doctorActivity,
  dropActivityTarget,
  restingIsUp,
  sendPulseNotes,
  setActivityTarget,
  shareActivity,
} from "./activity-doctor";
import { dateOnly, istDateString } from "./dates";

const settings = vi.hoisted((): Record<string, string> => ({}));
vi.mock("../settings/service", async (original) => {
  const real = await original<typeof import("../settings/service")>();
  return {
    ...real,
    getSystemSetting: async (...args: Parameters<typeof real.getSystemSetting>) =>
      args[1].startsWith("activity.") ? { value: settings[args[1]] ?? null, source: "database" } : real.getSystemSetting(...args),
  };
});

const run = randomUUID().slice(0, 8);
const me = `actdoc_${run}`;
const docs = { seen: `actdoc_a_${run}`, other: `actdoc_b_${run}` };
const profile: Record<string, string> = {};
/** Noon in India today, so notices are allowed. */
const noon = new Date(`${istDateString()}T12:00:00+05:30`);

beforeAll(async () => {
  await db.user.create({ data: { id: me, name: "Pat", email: `${me}@example.com`, patientProfile: { create: {} } } });
  for (const [k, id] of Object.entries(docs)) {
    await db.user.create({ data: { id, name: `Dr ${k}`, email: `${id}@example.com` } });
    profile[k] = (await db.doctorProfile.create({ data: { userId: id, slug: id, verificationStatus: "APPROVED" } })).id;
  }
  const startsAt = new Date(Date.now() - 20 * 86_400_000);
  await db.appointment.create({
    data: {
      doctorProfileId: profile.seen!,
      patientUserId: me,
      startsAt,
      endsAt: new Date(+startsAt + 900_000),
      status: "COMPLETED",
      idempotencyKey: `actdoc-${run}`,
    },
  });
});
beforeEach(async () => {
  for (const k of Object.keys(settings)) delete settings[k];
  settings["activity.enabled"] = "true";
  await db.activityDoctor.deleteMany({ where: { userId: me } });
  await db.activityDay.deleteMany({ where: { userId: me } });
  await db.patientMoment.deleteMany({ where: { userId: me } });
});
afterAll(async () => {
  await db.appointment.deleteMany({ where: { patientUserId: me } });
  await db.user.deleteMany({ where: { id: { in: [me, ...Object.values(docs)] } } });
});

/** Steps and resting pulse for the days `from`..`to` back from today. */
const days = (from: number, to: number, steps: number, restingPulse: number) =>
  db.activityDay.createMany({
    data: Array.from({ length: from - to + 1 }, (_, i) => ({
      userId: me,
      personKey: me,
      date: dateOnly(istDateString(noon, -(from - i))),
      steps,
      restingPulse,
      source: "manual",
    })),
  });

describe("sharing with a doctor", () => {
  it("is off at first and shows the doctor nothing", async () => {
    await days(7, 1, 6000, 62);
    expect(await activityDoctors(db, me)).toEqual([{ id: profile.seen, name: "Dr seen", sharing: false, target: null }]);
    expect(await doctorActivity(db, docs.seen, me, noon)).toMatchObject({ sharing: false, summary: null });
    expect(await activityForVisit(db, { doctorProfileId: profile.seen!, patientUserId: me, startsAt: noon }, noon)).toBeNull();
  });

  it("gives the last seven whole days against the seven before, and stops at once", async () => {
    await days(14, 8, 5000, 62);
    await days(7, 1, 6000, 64);
    await days(0, 0, 10, 90); // today is not over, so it does not count
    await shareActivity(db, me, { doctorId: profile.seen, share: true });
    const a = await doctorActivity(db, docs.seen, me, noon);
    expect(a!.summary).toMatchObject({
      from: istDateString(noon, -7),
      to: istDateString(noon, -1),
      week: { avgSteps: 6000, activeDays: 7, resting: 64 },
      before: { avgSteps: 5000, resting: 62 },
      readings: null,
    });
    const line = await activityForVisit(db, { doctorProfileId: profile.seen!, patientUserId: me, startsAt: noon }, noon);
    expect(line!.text).toContain("6,000 steps a day (1,000 more than the week before)");
    await shareActivity(db, me, { doctorId: profile.seen, share: false });
    expect((await doctorActivity(db, docs.seen, me, noon))!.summary).toBeNull();
  });

  it("is only for doctors the person has booked", async () => {
    await expect(shareActivity(db, me, { doctorId: profile.other, share: true })).rejects.toMatchObject({ status: 404 });
    await expect(doctorActivity(db, docs.other, me)).rejects.toMatchObject({ status: 404 });
    await expect(setActivityTarget(db, docs.other, me, { steps: 4000 })).rejects.toMatchObject({ status: 404 });
  });

  it("can be turned off while the tracker is off", async () => {
    await shareActivity(db, me, { doctorId: profile.seen, share: true });
    settings["activity.enabled"] = "false";
    expect(await doctorActivity(db, docs.seen, me)).toBeNull();
    await expect(shareActivity(db, me, { doctorId: profile.seen, share: true })).rejects.toMatchObject({ status: 404 });
    await shareActivity(db, me, { doctorId: profile.seen, share: false });
    expect((await activityDoctors(db, me))[0]!.sharing).toBe(false);
  });

  it("counts readings only against saved targets", async () => {
    await shareActivity(db, me, { doctorId: profile.seen, share: true });
    const at = new Date(`${istDateString(noon, -2)}T09:00:00+05:30`);
    await db.vitalReading.createMany({
      data: [
        { ownerUserId: me, type: "bp", value: 150, value2: 95, takenAt: at },
        { ownerUserId: me, type: "bp", value: 120, value2: 78, takenAt: at },
      ],
    });
    expect((await doctorActivity(db, docs.seen, me, noon))!.summary!.readings).toBeNull();
    await db.sugarPlan.create({ data: { userId: me, conditions: ["bp"], targetsByDoctorId: profile.seen } });
    expect((await doctorActivity(db, docs.seen, me, noon))!.summary!.readings).toEqual({ total: 2, outside: 1, targets: "doctor" });
    await db.sugarPlan.delete({ where: { userId: me } });
    await db.vitalReading.deleteMany({ where: { ownerUserId: me } });
  });
});

describe("a doctor's target", () => {
  it("names the doctor, keeps sharing as it was, and can be removed by either side", async () => {
    await setActivityTarget(db, docs.seen, me, { steps: 3000, note: " Build up slowly " });
    const row = (await activityView(db, me)).doctors![0]!;
    expect(row).toMatchObject({ name: "Dr seen", sharing: false, target: { steps: 3000, active: null, note: "Build up slowly" } });
    await dropActivityTarget(db, me, profile.seen!);
    expect((await activityDoctors(db, me))[0]!.target).toBeNull();
    await setActivityTarget(db, docs.seen, me, { active: 60 });
    expect(await setActivityTarget(db, docs.seen, me, { steps: "", active: "" })).toEqual({ target: null });
    await expect(setActivityTarget(db, docs.seen, me, { steps: 10 })).rejects.toMatchObject({ status: 400 });
  });

  it("needs a care plan when the setting says so", async () => {
    settings["activity.target_needs_plan"] = "true";
    expect((await doctorActivity(db, docs.seen, me))!.canSetTarget).toBe(false);
    await expect(setActivityTarget(db, docs.seen, me, { steps: 3000 })).rejects.toMatchObject({ code: "CARE_PLAN_NEEDED" });
  });
});

describe("the resting heart rate note", () => {
  const list = (n: number, from: number, value: number) =>
    Array.from({ length: n }, (_, i) => ({ date: istDateString(noon, -(from + i)), value }));
  it("needs enough days and a clear rise", () => {
    const today = istDateString(noon);
    expect(restingIsUp([...list(5, 0, 72), ...list(20, 7, 62)], today)).toBe(true);
    expect(restingIsUp([...list(5, 0, 68), ...list(20, 7, 62)], today)).toBe(false);
    expect(restingIsUp([...list(2, 0, 80), ...list(20, 7, 62)], today)).toBe(false);
    expect(restingIsUp([...list(5, 0, 80), ...list(6, 7, 62)], today)).toBe(false);
  });

  it("goes to the person once in seven days", async () => {
    await days(30, 7, 4000, 62);
    await days(6, 0, 4000, 75);
    const notices = () => db.patientMoment.count({ where: { userId: me, key: { startsWith: "pulse:" } } });
    await sendPulseNotes(db, new Date(`${istDateString()}T06:00:00+05:30`));
    expect(await notices()).toBe(0);
    await sendPulseNotes(db, noon);
    await sendPulseNotes(db, new Date(+noon + 86_400_000));
    expect(await notices()).toBe(1);
    expect((await activityView(db, me, {}, noon)).restingUp).toBe(true);
  });
});
