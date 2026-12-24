import { describe, expect, it } from "vitest";
import { cleanTargets, programMetrics } from "./programs";
import { labFlag, labRangeText } from "./lab-values";
import { adherenceOver } from "./medicines";

const now = new Date("2026-12-24T12:00:00Z"); // 5:30 pm IST
const ago = (d: number) => new Date(now.getTime() - d * 86400_000);

describe("programmes", () => {
  it("fills defaults and checks bounds", () => {
    expect(cleanTargets("hypertension", { sysMax: "135" })).toEqual({
      sysMax: 135,
      diaMax: 80,
    });
    expect(() => cleanTargets("hypertension", { sysMax: 300 })).toThrow(
      /between 90 and 200/,
    );
    expect(() => cleanTargets("thyroid", { tshMin: 5, tshMax: 4 })).toThrow(
      /upside down/,
    );
  });

  it("scores blood pressure and sugar against targets over 30 days", () => {
    const vitals = [
      { type: "bp", value: 128, value2: 78, context: null, takenAt: ago(1) },
      { type: "bp", value: 142, value2: 92, context: null, takenAt: ago(2) },
      { type: "bp", value: 150, value2: 95, context: null, takenAt: ago(40) },
      {
        type: "sugar",
        value: 120,
        value2: null,
        context: "fasting",
        takenAt: ago(1),
      },
      {
        type: "sugar",
        value: 210,
        value2: null,
        context: "after_meal",
        takenAt: ago(1),
      },
    ];
    const [bp] = programMetrics(
      "hypertension",
      { sysMax: 130, diaMax: 80 },
      vitals,
      [],
      now,
    );
    expect(bp).toMatchObject({
      readings: 2,
      inTarget: 1,
      inTargetPct: 50,
      last: { text: "128/78", ok: true },
    });
    const [fast, after] = programMetrics(
      "diabetes",
      { fastingMax: 130, afterMealMax: 180 },
      vitals,
      [],
      now,
    );
    expect(fast!.inTargetPct).toBe(100);
    expect(after!.inTargetPct).toBe(0);
  });

  it("uses lab TSH for thyroid and direction for weight", () => {
    const [tsh] = programMetrics(
      "thyroid",
      { tshMin: 0.4, tshMax: 4 },
      [],
      [{ test: "tsh", value: 6.2, takenOn: ago(10) }],
      now,
    );
    expect(tsh).toMatchObject({
      readings: 1,
      inTargetPct: 0,
      last: { text: "6.2 mIU/L", ok: false },
    });
    const w = (v: number, d: number) => ({
      type: "weight",
      value: v,
      value2: null,
      context: null,
      takenAt: ago(d),
    });
    const [wt] = programMetrics(
      "weight",
      { targetKg: 70 },
      [w(80, 20), w(78, 2)],
      [],
      now,
    );
    expect(wt!.last).toMatchObject({ text: "78 kg", ok: true });
  });
});

describe("lab values", () => {
  it("flags against the usual range", () => {
    expect(labFlag("tsh", 6)).toBe("high");
    expect(labFlag("hb", 10.5)).toBe("low");
    expect(labFlag("hdl", 55)).toBe("normal");
    expect(labRangeText("ldl")).toBe("below 100 mg/dL");
  });
});

describe("adherenceOver", () => {
  const r = {
    id: "r1",
    startDate: new Date("2026-12-01T00:00:00Z"),
    endDate: null,
    times: ["08:00", "20:00"],
    active: true,
  };
  const log = (day: string, n: number) =>
    Array.from({ length: n }, () => ({
      reminderId: "r1",
      date: new Date(`${day}T00:00:00Z`),
      status: "taken",
    }));
  it("counts the streak back from yesterday and today's passed slots", () => {
    const logs = [
      ...log("2026-12-24", 1),
      ...log("2026-12-23", 2),
      ...log("2026-12-22", 2),
      ...log("2026-12-21", 1),
    ];
    const a = adherenceOver([r], logs, now, 7);
    // Today: 08:00 passed and taken (20:00 not yet) → today counts.
    expect(a.streak).toBe(3);
    // 7 days: 13 scheduled (6×2 + 1 today), 6 taken.
    expect(a.pct).toBe(46);
  });
});
