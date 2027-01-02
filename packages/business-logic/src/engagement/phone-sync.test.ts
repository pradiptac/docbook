import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma as db } from "@docbook/database";
import { istDayStart } from "@docbook/validation";
import { activityView, addActivitySession, deleteActivityDay, deleteActivitySession, saveActivityDay } from "./activity";
import { istDateString } from "./dates";
import { addVital, deleteVital } from "./health-record";
import { connectPhone, disconnectPhone, phoneHealthView, syncPhoneDays } from "./phone-sync";

const settings = vi.hoisted((): Record<string, string> => ({ "activity.enabled": "true", "activity.phone_sync": "true" }));
vi.mock("../settings/service", async (original) => {
  const real = await original<typeof import("../settings/service")>();
  return {
    ...real,
    getSystemSetting: async (...args: Parameters<typeof real.getSystemSetting>) =>
      args[1].startsWith("activity.") ? { value: settings[args[1]] ?? null, source: "database" } : real.getSystemSetting(...args),
  };
});

const me = `phone_${randomUUID().slice(0, 8)}`;
const day = istDateString(new Date(), -2);
const at = (hour: number, minute = 0) => new Date(istDayStart(day).getTime() + (hour * 60 + minute) * 60_000).toISOString();
const ALL = ["steps", "distance", "calories", "workouts", "heart", "resting", "sleep", "weight", "bp", "sugar"];
const connect = (kinds = ALL, deviceId = "p1") => connectPhone(db, me, { platform: "health_connect", deviceId, kinds });
const sync = (days: unknown[], deviceId = "p1") => syncPhoneDays(db, me, { deviceId, days });
const full = {
  date: day,
  steps: 7200,
  distanceKm: 5.1,
  calories: 240,
  sleepMinutes: 432,
  restingPulse: 62,
  heart: [
    { hour: 7, low: 58, avg: 80, high: 131 },
    { hour: 8, low: 55, avg: 70, high: 90 },
  ],
  workouts: [
    { id: "w1", kind: "Walk", start: at(7), end: at(7, 32) },
    { id: "w1-watch", kind: "Walk", start: at(7, 1), end: at(7, 30) },
    { id: "w2", kind: "Zumba", start: at(18), end: at(18, 20) },
  ],
  readings: [
    { id: "r1", type: "weight", value: 71.34, takenAt: at(6) },
    { id: "r2", type: "bp", value: 128, value2: 82, takenAt: at(6, 5) },
    { id: "r3", type: "sugar", value: 102, context: "fasting", takenAt: at(6, 10) },
  ],
};
/** Everything kept for the day, without the times rows were written. */
const snapshot = async () => ({
  days: await db.activityDay.findMany({ where: { userId: me }, omit: { updatedAt: true }, orderBy: { date: "asc" } }),
  sessions: await db.activitySession.findMany({ where: { userId: me }, orderBy: { startAt: "asc" } }),
  hours: await db.heartRateHour.findMany({ where: { userId: me }, orderBy: { hour: "asc" } }),
  vitals: await db.vitalReading.findMany({ where: { ownerUserId: me }, orderBy: { takenAt: "asc" } }),
});

beforeAll(async () => {
  await db.user.create({ data: { id: me, name: "Test", email: `${me}@example.com`, patientProfile: { create: {} } } });
});
beforeEach(async () => {
  Object.assign(settings, { "activity.enabled": "true", "activity.phone_sync": "true" });
  await disconnectPhone(db, me, true);
  await db.activityDay.deleteMany({ where: { userId: me } });
  await db.activitySession.deleteMany({ where: { userId: me } });
  await db.vitalReading.deleteMany({ where: { ownerUserId: me } });
});
afterAll(async () => {
  await db.user.deleteMany({ where: { id: me } });
});

describe("phone sync", () => {
  it("is not there while switched off, but stopping and deleting still work", async () => {
    await connect();
    await sync([full]);
    settings["activity.phone_sync"] = "false";
    await expect(connect()).rejects.toMatchObject({ status: 404 });
    await expect(sync([full])).rejects.toMatchObject({ status: 404 });
    expect(await phoneHealthView(db, me)).toMatchObject({ enabled: false, hasData: true });
    await disconnectPhone(db, me, true);
    expect(await phoneHealthView(db, me)).toEqual({ enabled: false, link: null, hasData: false });
  });

  it("saves a day, and sending it again changes nothing", async () => {
    await connect();
    await sync([full]);
    const once = await snapshot();
    expect(once.days).toMatchObject([
      { steps: 7200, distanceM: 5100, calories: 240, sleepMinutes: 432, restingPulse: 62, source: "health_connect" },
    ]);
    expect(once.sessions.map((s) => [s.externalId, s.kind, s.minutes, s.effort])).toEqual([
      ["w1", "Walk", 32, null],
      ["w2", "Workout", 20, null],
    ]);
    expect(once.hours).toHaveLength(2);
    expect(once.vitals.map((v) => [v.type, v.value, v.value2, v.context])).toEqual([
      ["weight", 71.3, null, null],
      ["bp", 128, 82, null],
      ["sugar", 102, null, "fasting"],
    ]);
    await Promise.all([sync([full]), sync([full])]);
    expect(await snapshot()).toEqual(once);

    const v = await activityView(db, me);
    const p = v.points.find((x) => x.date === day)!;
    expect(p).toMatchObject({ steps: 7200, minutes: 52, fromPhone: true });
    expect(v.readings).toEqual(
      expect.arrayContaining([
        { type: "heart", date: day, value: 131, value2: 55 },
        { type: "resting", date: day, value: 62, value2: null },
        { type: "sleep", date: day, value: 7.2, value2: null },
      ]),
    );
    expect(v.phone).toMatchObject({ enabled: true, hasData: true, link: { platform: "health_connect" } });
  });

  it("follows the phone when something there changed or went away", async () => {
    await connect();
    await sync([full]);
    await sync([{ ...full, steps: 8000, workouts: [full.workouts[2]], readings: [full.readings[0]], heart: [] }]);
    const s = await snapshot();
    expect(s.days[0]!.steps).toBe(8000);
    expect(s.sessions.map((x) => x.externalId)).toEqual(["w2"]);
    expect(s.vitals.map((x) => x.externalId)).toEqual(["r1"]);
    expect(s.hours).toEqual([]);
  });

  it("does not count typed numbers twice", async () => {
    await saveActivityDay(db, me, { date: day, steps: 5000, distanceKm: 4 });
    await addActivitySession(db, me, { date: day, kind: "Walk", minutes: 30, effort: 3 });
    await addActivitySession(db, me, { date: day, kind: "Yoga", minutes: 30, effort: 1 });
    await addVital(db, me, { type: "weight", value: 71.3, takenAt: at(6, 20) });
    await connect();
    await sync([{ ...full, distanceKm: undefined }]);
    const s = await snapshot();
    expect(s.days).toMatchObject([{ steps: 7200, distanceM: 4000, source: "health_connect" }]);
    expect(s.sessions.filter((x) => x.kind === "Walk")).toMatchObject([{ externalId: "w1", effort: 3 }]);
    expect(s.sessions.some((x) => x.kind === "Yoga" && x.source === "manual")).toBe(true);
    expect(s.vitals.filter((x) => x.type === "weight")).toMatchObject([{ source: null }]);
  });

  it("keeps the phone's numbers from being typed over while it is connected", async () => {
    await connect(["steps"]);
    await sync([full]);
    await expect(saveActivityDay(db, me, { date: day, steps: 1 })).rejects.toThrow(/Your phone counts/);
    await expect(deleteActivityDay(db, me, { date: day })).rejects.toThrow(/Your phone counts/);
    await saveActivityDay(db, me, { date: day, steps: 7200, calories: 300 });
    expect((await snapshot()).days).toMatchObject([{ steps: 7200, calories: 300, source: "health_connect", sleepMinutes: null }]);
    await disconnectPhone(db, me, false);
    await saveActivityDay(db, me, { date: day, steps: 1 });
    expect((await snapshot()).days).toMatchObject([{ steps: 1, source: "manual" }]);
  });

  it("is finished only once today has arrived", async () => {
    await connect();
    await sync([full]);
    expect((await phoneHealthView(db, me)).link!.lastSyncAt).toBeNull();
    await sync([{ date: istDateString(), steps: 10 }]);
    expect((await phoneHealthView(db, me)).link!.lastSyncAt).not.toBeNull();
  });

  it("reads only what was turned on", async () => {
    await connect(["steps"]);
    await sync([full]);
    const s = await snapshot();
    expect(s.days).toMatchObject([{ steps: 7200, distanceM: null, calories: null, sleepMinutes: null, restingPulse: null }]);
    expect([s.sessions, s.hours, s.vitals]).toEqual([[], [], []]);
  });

  it("leaves out values that cannot be right", async () => {
    await connect();
    await sync([
      {
        date: day,
        steps: 900_000,
        calories: "12",
        sleepMinutes: 420,
        heart: [{ hour: 4, low: 90, avg: 60, high: 70 }, null, { hour: 30, low: 50, avg: 60, high: 70 }],
        workouts: [
          { id: "x", kind: "Run", start: at(23), end: at(20) },
          { id: "y", kind: "Run", start: at(30), end: at(31) },
          { kind: "Run", start: at(1), end: at(2) },
        ],
        readings: [
          { id: "z", type: "bp", value: 80, value2: 120, takenAt: at(5) },
          { id: "q", type: "temp", value: 99, takenAt: at(5) },
        ],
      },
    ]);
    const s = await snapshot();
    expect(s.days).toMatchObject([{ steps: null, calories: null, sleepMinutes: 420, source: "manual" }]);
    expect([s.sessions, s.hours, s.vitals]).toEqual([[], [], []]);
    await expect(sync([{ date: istDateString(new Date(), 1) }])).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(sync([{ date: "2026-02-31" }])).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(sync(Array(11).fill(full))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("takes one phone at a time", async () => {
    await expect(sync([full])).rejects.toMatchObject({ code: "NOT_CONNECTED" });
    await connect();
    await expect(connect(ALL, "p2")).rejects.toMatchObject({ status: 409 });
    await expect(sync([full], "p2")).rejects.toMatchObject({ status: 409 });
    await expect(connect([])).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("does not bring back what the person removed", async () => {
    await connect();
    await sync([full]);
    const s = await snapshot();
    await deleteActivitySession(db, me, s.sessions[1]!.id);
    await deleteVital(db, me, s.vitals[0]!.id);
    await sync([full]);
    const after = await snapshot();
    expect(after.sessions.map((x) => x.externalId)).toEqual(["w1"]);
    expect(after.vitals.map((x) => x.externalId)).toEqual(["r2", "r3"]);
  });

  it("deletes what the phone sent and keeps what was typed", async () => {
    const typed = istDateString(new Date(), -3);
    await saveActivityDay(db, me, { date: typed, steps: 3000 });
    await addActivitySession(db, me, { date: day, kind: "Yoga", minutes: 30, effort: 1 });
    await addVital(db, me, { type: "pulse", value: 70 });
    await connect();
    await sync([full, { date: typed, sleepMinutes: 400 }]);
    await disconnectPhone(db, me, true);
    const s = await snapshot();
    expect(s.days).toMatchObject([{ steps: 3000, sleepMinutes: null, source: "manual" }]);
    expect(s.sessions.map((x) => x.kind)).toEqual(["Yoga"]);
    expect(s.vitals.map((x) => x.type)).toEqual(["pulse"]);
    expect(s.hours).toEqual([]);
  });
});
