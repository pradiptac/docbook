import { describe, expect, it } from "vitest";
import { SUGAR_DEFAULT_TARGETS, rateReadings } from "./sugar";
import {
  SUGAR_CAMP_TEMPLATE,
  a1cDue,
  rangeShare,
  sugarState,
} from "./sugar-care";
import { EVENT_TOPICS } from "./health-events";

const T = "2027-01-10";
let n = 0;
const s = (day: string, value: number, context = "fasting") => ({
  id: `r${n++}`,
  type: "sugar" as const,
  value,
  value2: null,
  context,
  takenAt: new Date(`${day}T09:00:00+05:30`),
});
const bp = (day: string, sys: number, dia: number) => ({
  id: `r${n++}`,
  type: "bp" as const,
  value: sys,
  value2: dia,
  context: null,
  takenAt: new Date(`${day}T09:00:00+05:30`),
});
const rate = (rows: Parameters<typeof rateReadings>[0]) =>
  rateReadings(rows, SUGAR_DEFAULT_TARGETS);
const plan = (conditions = ["diabetes"], createdDay = "2026-12-01") => ({
  status: "active",
  createdDay,
  conditions,
});

describe("Plan Q2: Steady sugar for doctors and clinics", () => {
  it("puts a low first, then a very high reading, then mostly out of range", () => {
    expect(sugarState(plan(), rate([s(T, 110), s("2027-01-05", 62)]), T)).toBe(
      "low",
    );
    expect(
      sugarState(plan(), rate([s(T, 110), s("2027-01-05", 320, "random")]), T),
    ).toBe("very_high");
    expect(
      sugarState(
        plan(),
        rate([s(T, 160), s("2027-01-09", 150), s("2027-01-08", 110)]),
        T,
      ),
    ).toBe("out_of_range");
    expect(
      sugarState(
        plan(),
        rate([s(T, 100), s("2027-01-09", 150), s("2027-01-08", 110)]),
        T,
      ),
    ).toBe("steady");
  });

  it("only judges control with at least 3 readings, and only for the patient's conditions", () => {
    expect(
      rangeShare(rate([s(T, 160), s("2027-01-09", 150)]), "sugar", T),
    ).toEqual({
      count: 2,
      pct: null,
    });
    const highBp = rate([
      bp(T, 150, 95),
      bp("2027-01-09", 150, 95),
      bp("2027-01-08", 150, 95),
    ]);
    expect(sugarState(plan(["diabetes"]), highBp, T)).toBe("steady");
    expect(sugarState(plan(["bp"]), highBp, T)).toBe("out_of_range");
  });

  it("tells new patients from quiet ones and skips paused plans", () => {
    expect(sugarState(plan(["diabetes"], "2027-01-08"), [], T)).toBe("new");
    expect(sugarState(plan(), rate([s("2026-12-20", 100)]), T)).toBe("quiet");
    expect(
      sugarState({ ...plan(), status: "stopped" }, rate([s(T, 50)]), T),
    ).toBe("ended");
  });

  it("makes HbA1c due after 3 months or when never tested", () => {
    expect(a1cDue(null, T)).toBe(true);
    expect(a1cDue("2026-11-01", T)).toBe(false);
    expect(a1cDue("2026-10-01", T)).toBe(true);
  });

  it("has a diabetes camp on an existing topic", () => {
    expect(SUGAR_CAMP_TEMPLATE.topic).toBe("diabetes");
    expect(EVENT_TOPICS).toContain(SUGAR_CAMP_TEMPLATE.topic);
  });
});
