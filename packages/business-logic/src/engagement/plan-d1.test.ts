import { describe, expect, it } from "vitest";
import {
  diaryStreak,
  saveDiaryEntry,
  summariseDiary,
  weekStart,
  weekStreak,
  weightProgress,
  weightReached,
  type DiaryEntryDto,
} from "./diary";
import { ageOn, cleanContacts } from "./emergency-card";

const e = (date: string, over: Partial<DiaryEntryDto> = {}): DiaryEntryDto => ({
  date,
  mood: 3,
  energy: null,
  sleepHours: null,
  pain: null,
  symptoms: [],
  note: null,
  ...over,
});

describe("health diary", () => {
  it("counts the streak back from today, or from yesterday before today is filled", () => {
    expect(
      diaryStreak(
        ["2026-12-24", "2026-12-23", "2026-12-22", "2026-12-20"],
        "2026-12-24",
      ),
    ).toBe(3);
    expect(diaryStreak(["2026-12-23", "2026-12-22"], "2026-12-24")).toBe(2);
    expect(diaryStreak(["2026-12-21"], "2026-12-24")).toBe(0);
  });

  it("summarises mood, pain, sleep, top symptoms and red flags", () => {
    const s = summariseDiary([
      e("2026-12-20", {
        mood: 2,
        pain: 3,
        sleepHours: 6,
        symptoms: ["headache"],
      }),
      e("2026-12-21", {
        mood: 4,
        pain: 8,
        sleepHours: 7,
        symptoms: ["headache", "chest_pain"],
      }),
    ]);
    expect(s.days).toBe(2);
    expect(s.avgMood).toBe(3);
    expect(s.maxPain).toBe(8);
    expect(s.avgSleep).toBe(6.5);
    expect(s.topSymptoms[0]).toMatchObject({ key: "headache", days: 2 });
    expect(s.redFlags.map((r) => r.label)).toEqual(["Chest pain", "Pain 8/10"]);
  });

  it("only takes today or yesterday, and needs a mood", async () => {
    const saved: unknown[] = [];
    const db = {
      healthDiaryEntry: {
        upsert: async (a: { create: Record<string, unknown> }) => {
          saved.push(a.create);
          return { ...a.create, date: a.create.date as Date } as never;
        },
      },
    } as never;
    const now = new Date("2026-12-24T06:00:00Z"); // 24 Dec, 11:30 IST
    await expect(
      saveDiaryEntry(db, "u1", { date: "2026-12-20", mood: 3 }, now),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      saveDiaryEntry(db, "u1", { mood: 9 }, now),
    ).rejects.toMatchObject({ status: 400 });
    await expect(saveDiaryEntry(db, "u1", {}, now)).rejects.toMatchObject({
      status: 400,
    });
    const r = await saveDiaryEntry(
      db,
      "u1",
      {
        date: "2026-12-23",
        mood: 4,
        symptoms: ["breathless", "made_up"],
        sleepHours: 7.3,
      },
      now,
    );
    expect(r.entry).toMatchObject({
      date: "2026-12-23",
      mood: 4,
      symptoms: ["breathless"],
      sleepHours: 7.5,
    });
    expect(r.redFlag).toBe(true);
  });
});

describe("health goals", () => {
  it("weeks start on Monday", () => {
    expect(weekStart("2026-12-24")).toBe("2026-12-21"); // Thursday
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    expect(weekStart("2026-12-27")).toBe("2026-12-21"); // Sunday
  });

  it("counts met weeks in a row; this week only once it's met", () => {
    const met = new Map([
      ["2026-12-21", false],
      ["2026-12-14", true],
      ["2026-12-07", true],
      ["2026-11-30", false],
    ]);
    expect(weekStreak(met, "2026-12-21")).toBe(2);
    met.set("2026-12-21", true);
    expect(weekStreak(met, "2026-12-21")).toBe(3);
  });

  it("measures weight progress either way", () => {
    expect(weightProgress(90, 80, 85)).toBe(50);
    expect(weightProgress(90, 80, 92)).toBe(0);
    expect(weightProgress(50, 55, 54)).toBe(80);
    expect(weightReached(90, 80, 80.1)).toBe(true);
    expect(weightReached(50, 55, 54)).toBe(false);
  });
});

describe("emergency card", () => {
  it("keeps up to three contacts with a name and a real phone", () => {
    expect(
      cleanContacts([
        { name: "Ravi", relation: "Son", phone: "+91 98111 22233" },
        { name: "", phone: "" },
        { name: "Asha", phone: "9811122234" },
        { name: "B", phone: "9811122235" },
        { name: "C", phone: "9811122236" },
      ]),
    ).toEqual([
      { name: "Ravi", relation: "Son", phone: "+919811122233" },
      { name: "Asha", relation: "", phone: "9811122234" },
      { name: "B", relation: "", phone: "9811122235" },
    ]);
    expect(() => cleanContacts([{ name: "X", phone: "123" }])).toThrow(/phone/);
  });

  it("works out age on a day", () => {
    expect(ageOn(new Date("1960-12-25T00:00:00Z"), "2026-12-24")).toBe(65);
    expect(ageOn(new Date("1960-12-24T00:00:00Z"), "2026-12-24")).toBe(66);
    expect(ageOn(null, "2026-12-24")).toBeNull();
  });
});
