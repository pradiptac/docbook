import { describe, expect, it } from "vitest";
import {
  babySize,
  gestation,
  kickSessionNeedsDoctor,
  PREGNANCY_SCHEDULE,
  pregnancyItemState,
  readPregnancyDates,
} from "./pregnancy";
import { cycleSummary } from "./cycle";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe("pregnancy weeks", () => {
  it("counts completed weeks and days from the last period", () => {
    expect(gestation(d("2026-06-01"), d("2026-06-01"))).toMatchObject({
      week: 0,
      day: 0,
      trimester: 1,
    });
    expect(gestation(d("2026-06-01"), d("2026-08-27"))).toMatchObject({
      week: 12,
      day: 3,
      trimester: 1,
    });
    expect(gestation(d("2026-06-01"), d("2026-09-01")).trimester).toBe(2);
    expect(gestation(d("2026-06-01"), d("2026-12-15")).trimester).toBe(3);
  });

  it("puts the due date 280 days after the last period, from either date", () => {
    const now = d("2026-09-01");
    expect(
      readPregnancyDates({ lmpDate: "2026-06-01" }, now)
        .dueDate.toISOString()
        .slice(0, 10),
    ).toBe("2027-03-08");
    expect(
      readPregnancyDates({ dueDate: "2027-03-08" }, now)
        .lmpDate.toISOString()
        .slice(0, 10),
    ).toBe("2026-06-01");
  });

  it("rejects future or very old dates", () => {
    expect(() =>
      readPregnancyDates({ lmpDate: "2026-10-01" }, d("2026-09-01")),
    ).toThrow(/future/);
    expect(() =>
      readPregnancyDates({ lmpDate: "2025-01-01" }, d("2026-09-01")),
    ).toThrow(/43 weeks/);
    expect(() => readPregnancyDates({}, d("2026-09-01"))).toThrow();
  });

  it("marks schedule items by week", () => {
    const nt = PREGNANCY_SCHEDULE.find((i) => i.key === "nt_scan")!;
    expect(pregnancyItemState(nt, 9, false)).toBe("later");
    expect(pregnancyItemState(nt, 12, false)).toBe("now");
    expect(pregnancyItemState(nt, 16, false)).toBe("missed");
    expect(pregnancyItemState(nt, 16, true)).toBe("done");
    expect(pregnancyItemState(PREGNANCY_SCHEDULE[0]!, 5, false)).toBe("habit");
  });

  it("has unique keys and sensible windows", () => {
    expect(new Set(PREGNANCY_SCHEDULE.map((i) => i.key)).size).toBe(
      PREGNANCY_SCHEDULE.length,
    );
    for (const i of PREGNANCY_SCHEDULE)
      expect(i.fromWeek).toBeLessThanOrEqual(i.toWeek);
  });

  it("knows roughly how big the baby is", () => {
    expect(babySize(6)).toBeNull();
    expect(babySize(21)).toMatch(/25 cm/);
  });

  it("flags a kick count that took too long or fell short", () => {
    expect(kickSessionNeedsDoctor({ kicks: 10, minutes: 45 })).toBe(false);
    expect(kickSessionNeedsDoctor({ kicks: 10, minutes: 130 })).toBe(true);
    expect(kickSessionNeedsDoctor({ kicks: 6, minutes: 120 })).toBe(true);
  });
});

describe("cycle tracker", () => {
  const log = (s: string, e?: string) => ({
    startOn: d(s),
    endOn: e ? d(e) : null,
  });

  it("uses defaults with a single period and predicts from it", () => {
    const s = cycleSummary([log("2026-12-01", "2026-12-05")], d("2026-12-10"));
    expect(s.cycleDays).toBe(28);
    expect(s.periodDays).toBe(5);
    expect(s.nextStart).toBe("2026-12-29");
    expect(s.cycleDay).toBe(10);
    expect(s.reliable).toBe(false);
    expect(s.fertileWindow).toBeNull();
  });

  it("averages her own cycles and estimates the fertile window", () => {
    const s = cycleSummary(
      [
        log("2026-09-01", "2026-09-05"),
        log("2026-09-31".replace("09-31", "10-01"), "2026-10-05"),
        log("2026-10-31", "2026-11-04"),
        log("2026-11-30", "2026-12-04"),
      ],
      d("2026-12-10"),
    );
    expect(s.cycleDays).toBe(30);
    expect(s.nextStart).toBe("2026-12-30");
    expect(s.fertileWindow).toEqual({
      from: "2026-12-11",
      to: "2026-12-17",
      ovulation: "2026-12-16",
    });
    expect(s.notes).toEqual([]);
  });

  it("notes unusual cycles and a late period in plain words", () => {
    const s = cycleSummary(
      [log("2026-08-01", "2026-08-09"), log("2026-08-19"), log("2026-10-01")],
      d("2026-12-10"),
    );
    expect(s.notes.some((n) => /shorter than 21|longer than 35/.test(n))).toBe(
      true,
    );
    expect(s.notes.some((n) => /more than 7 days/.test(n))).toBe(true);
    expect(s.lateDays).toBeGreaterThan(7);
    expect(s.notes.some((n) => /later than expected/.test(n))).toBe(true);
  });

  it("leaves out long gaps (missed logs) from the average", () => {
    const s = cycleSummary(
      [log("2026-01-01"), log("2026-06-01"), log("2026-06-29")],
      d("2026-07-01"),
    );
    expect(s.cycleDays).toBe(28);
    expect(s.cyclesCounted).toBe(1);
  });
});
