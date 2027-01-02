import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma as real } from "@docbook/database";
import {
  activityView,
  addActivitySession,
  deleteActivityDay,
  deleteActivitySession,
  getActivityConfig,
  saveActivityDay,
  suggestActivityGoals,
  summariseActivity,
  type ActivityPoint,
} from "./activity";
import { parseWorkoutTypes, validateActivitySetting } from "./activity-settings";
import { syncCarePoints } from "./care-points";
import { createGoal, goalsView } from "./diary";
import { istDateString } from "./dates";

const point = (steps: number | null, minutes = 0): ActivityPoint => ({ date: "2026-01-01", steps, minutes, distanceKm: null, fromPhone: false, calories: null });

/** Settings answered here, so that other tests are not affected. */
const settings = vi.hoisted((): Record<string, string> => ({ "activity.enabled": "true", "points.enabled": "true" }));
vi.mock("../settings/service", async (original) => {
  const real = await original<typeof import("../settings/service")>();
  return {
    ...real,
    getSystemSetting: async (...args: Parameters<typeof real.getSystemSetting>) =>
      /^(activity|points)\./.test(args[1]) ? { value: settings[args[1]] ?? null, source: "database" } : real.getSystemSetting(...args),
  };
});
const db = real;

describe("sums and settings", () => {
  it("leaves days without steps out of the average", () => {
    expect(summariseActivity([point(4000), point(null), point(6000, 20), point(0), point(null, 10)])).toEqual({
      avgSteps: 3333,
      stepDays: 3,
      totalMinutes: 30,
      activeDays: 3,
    });
    expect(summariseActivity([point(null)])).toMatchObject({ avgSteps: null, activeDays: 0 });
  });
  it("suggests a goal a little above what the person does", () => {
    expect(suggestActivityGoals([])).toEqual({ steps: 4000, active: 60 });
    expect(suggestActivityGoals([point(3000), point(3000), point(3000, 120)])).toEqual({ steps: 3500, active: 70 });
    expect(suggestActivityGoals(Array(5).fill(point(30_000, 300)))).toEqual({ steps: 10_000, active: 150 });
  });
  it("reads and checks the workout list", () => {
    expect(parseWorkoutTypes(" Walk, run ,walk,\nTai  chi,")).toEqual(["Walk", "run", "Tai chi"]);
    expect(validateActivitySetting("activity.workout_types", " , ")).toMatch(/1 to 20/);
    expect(validateActivitySetting("activity.enabled", "maybe")).toMatch(/on or off/);
    expect(validateActivitySetting("activity.points", "false")).toBeNull();
  });
});

describe("activity of a person and their family", () => {
  const tag = `act_${randomUUID().slice(0, 8)}`;
  const me = `${tag}_me`;
  const other = `${tag}_other`;
  const today = istDateString();
  let child = "";
  let self = "";
  beforeAll(async () => {
    for (const id of [me, other])
      await real.user.create({ data: { id, name: "Test", email: `${id}@example.com`, patientProfile: { create: {} } } });
    const profile = await real.patientProfile.findUniqueOrThrow({ where: { userId: me } });
    child = (await real.patientFamilyMember.create({ data: { patientProfileId: profile.id, fullName: "Child", relationship: "CHILD" } })).id;
    self = (await real.patientFamilyMember.create({ data: { patientProfileId: profile.id, fullName: "Me", relationship: "SELF" } })).id;
  });
  afterAll(async () => {
    await real.healthGoal.deleteMany({ where: { userId: { in: [me, other] } } });
    await real.carePointEntry.deleteMany({ where: { userId: { in: [me, other] } } });
    await real.vitalReading.deleteMany({ where: { ownerUserId: me } });
    await real.user.deleteMany({ where: { id: { in: [me, other] } } });
  });

  it("is not there while switched off", async () => {
    settings["activity.enabled"] = "false";
    await expect(activityView(db, me)).rejects.toMatchObject({ status: 404 });
    await expect(saveActivityDay(db, me, { date: today, steps: 1 })).rejects.toMatchObject({ status: 404 });
    await expect(createGoal(db, me, { kind: "steps", target: 5000 })).rejects.toThrow("Choose a goal.");
    settings["activity.enabled"] = "true";
    expect((await getActivityConfig(db)).types).toContain("Walk");
  });

  it("keeps one row a day, and each person's days apart", async () => {
    await saveActivityDay(db, me, { date: today, steps: "4000" });
    await saveActivityDay(db, me, { date: today, steps: 5200, distanceKm: "3.25", member: self });
    await saveActivityDay(db, me, { date: today, steps: 900, member: child });
    const mine = await activityView(db, me);
    expect(mine.todayPoint).toMatchObject({ steps: 5200, distanceKm: 3.25, calories: null });
    expect(mine.points).toHaveLength(7);
    expect(mine.people).toEqual([{ id: child, name: "Child" }]);
    const kids = await activityView(db, me, { member: child, days: "30" });
    expect(kids.points).toHaveLength(30);
    expect(kids.todayPoint.steps).toBe(900);
    expect(kids.suggested).toBeNull();
  });

  it("refuses wrong values, other people's family and other people's rows", async () => {
    const bad = (raw: Record<string, unknown>) => expect(saveActivityDay(db, me, { date: today, ...raw })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await bad({});
    await bad({ steps: -1 });
    await bad({ steps: 100_001 });
    await bad({ steps: [5] });
    await bad({ steps: 10, date: istDateString(new Date(), 1) });
    await bad({ steps: 10, date: istDateString(new Date(), -91) });
    await bad({ steps: 10, date: "2026-02-31" });
    await expect(saveActivityDay(db, other, { date: today, steps: 5, member: child })).rejects.toMatchObject({ status: 404 });
    await expect(activityView(db, other, { member: child })).rejects.toMatchObject({ status: 404 });
    const s = await addActivitySession(db, me, { date: today, kind: "walk", minutes: 30, effort: 1 });
    await expect(deleteActivitySession(db, other, s.id)).rejects.toMatchObject({ status: 404 });
    await expect(addActivitySession(db, me, { date: today, kind: "Chess", minutes: 30, effort: 1 })).rejects.toThrow("Choose a workout.");
    for (let i = 0; i < 2; i++) await addActivitySession(db, me, { date: today, kind: "Gym", minutes: 600, effort: 3 });
    await expect(addActivitySession(db, me, { date: today, kind: "Gym", minutes: 600, effort: 3 })).rejects.toThrow(/one day can hold/);
    const v = await activityView(db, me);
    expect(v.sessions.find((x) => x.id === s.id)?.kind).toBe("Walk");
    expect(v.todayPoint.minutes).toBe(1230);
  });

  it("shows readings of the same person on the same days", async () => {
    await real.vitalReading.createMany({
      data: [
        { ownerUserId: me, familyMemberId: self, type: "bp", value: 120, value2: 80, takenAt: new Date() },
        { ownerUserId: me, familyMemberId: child, type: "weight", value: 20, takenAt: new Date() },
      ],
    });
    expect((await activityView(db, me)).readings).toEqual([{ type: "bp", date: today, value: 120, value2: 80 }]);
    expect((await activityView(db, me, { member: child })).readings.map((r) => r.type)).toEqual(["weight"]);
  });

  it("counts goals from the person's own activity, and hides them from older apps", async () => {
    await createGoal(db, me, { kind: "steps", target: 5000 });
    await createGoal(db, me, { kind: "active", target: 2000 });
    await expect(createGoal(db, me, { kind: "steps", target: 10 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const g = (await goalsView(db, me, new Date(), { activity: true })).active;
    expect(g.find((x) => x.kind === "steps")).toMatchObject({ progress: 20, onTrack: false, targetText: "5,000 steps a day" });
    expect(g.find((x) => x.kind === "active")).toMatchObject({ currentText: "1230 of 2000 minutes this week", hint: "770 more minutes this week." });
    const old = await goalsView(db, me);
    expect(old.active).toEqual([]);
    expect(old.kinds.map((k) => k.kind)).toEqual(["weight", "bp", "sugar", "diary"]);
  });

  it("gives points once for an active day written down in time", async () => {
    await saveActivityDay(db, me, { date: istDateString(new Date(), -5), steps: 9000 });
    await syncCarePoints(db, me);
    await syncCarePoints(db, me);
    const rows = await real.carePointEntry.findMany({ where: { userId: me, reason: "activity" } });
    expect(rows.map((r) => r.refId)).toEqual([today]);
  });

  it("removes a day", async () => {
    await deleteActivityDay(db, me, { date: today, member: child });
    await expect(deleteActivityDay(db, me, { date: today, member: child })).rejects.toMatchObject({ status: 404 });
    expect((await activityView(db, me)).todayPoint.steps).toBe(5200);
  });
});
