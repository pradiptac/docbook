import { describe, expect, it } from "vitest";
import {
  dietDayState,
  dietProgress,
  mealTimeLabel,
  plateBalanced,
} from "./diet";
import {
  DIET_TEMPLATES,
  FOOD_TIPS,
  dietTemplate,
  foodTip,
  mealSlot,
  templateMeals,
} from "./diet-library";

const log = (
  day: string,
  meals: string[],
  water = 0,
  extra: Partial<{
    plate: string[];
    avoided: boolean | null;
    weightKg: number | null;
  }> = {},
) => ({
  day,
  meals,
  water,
  plate: [],
  avoided: null,
  weightKg: null,
  ...extra,
});

describe("diet day state", () => {
  const ids = ["a", "b", "c"];
  it("is full when every meal is eaten and water is met", () => {
    expect(dietDayState(undefined, ids, 8)).toBe("none");
    expect(dietDayState(log("2026-12-26", []), ids, 8)).toBe("none");
    expect(dietDayState(log("2026-12-26", ["a"]), ids, 8)).toBe("partly");
    expect(dietDayState(log("2026-12-26", ["a", "b", "c"], 6), ids, 8)).toBe(
      "partly",
    );
    expect(dietDayState(log("2026-12-26", ["a", "b", "c"], 8), ids, 8)).toBe(
      "full",
    );
    expect(dietDayState(log("2026-12-26", [], 3), ids, 8)).toBe("partly");
  });
  it("checks a balanced plate and reads times", () => {
    expect(plateBalanced(["veg", "protein", "grain", "curd"])).toBe(true);
    expect(plateBalanced(["veg", "grain"])).toBe(false);
    expect(mealTimeLabel("06:30")).toBe("6:30 am");
    expect(mealTimeLabel("13:05")).toBe("1:05 pm");
    expect(mealTimeLabel("00:15")).toBe("12:15 am");
  });
});

describe("diet progress", () => {
  it("sums days, water, meals, foods avoided, plates and weight", () => {
    const p = {
      startsOn: "2026-12-20",
      weeks: 4,
      mealIds: ["a", "b"],
      waterGlasses: 8,
    };
    const logs = [
      log("2026-12-20", ["a", "b"], 8, {
        plate: ["veg", "protein", "grain"],
        avoided: true,
        weightKg: 82,
      }),
      log("2026-12-21", ["a"], 6, { avoided: false }),
      log("2026-12-23", ["a", "b"], 9, { weightKg: 81.4 }),
      log("2026-12-19", ["a", "b"], 8), // before the start
    ];
    const r = dietProgress(p, logs, "2026-12-23");
    expect(r.elapsed).toBe(4);
    expect(r.logged).toBe(3);
    expect(r.full).toBe(2);
    expect(r.partly).toBe(1);
    expect(r.avgWater).toBe(7.7);
    expect(r.mealsPct).toBe(83);
    expect(r.avoidedDays).toBe(1);
    expect(r.slipDays).toBe(1);
    expect(r.balancedDays).toBe(1);
    expect([r.firstWeight, r.lastWeight]).toEqual([82, 81.4]);
    expect(r.week).toEqual({ index: 1, of: 4, done: 3, target: 4 });
    expect(r.lastLogDay).toBe("2026-12-23");
  });
  it("has nothing before the start", () => {
    const r = dietProgress(
      { startsOn: "2027-01-05", weeks: 2, mealIds: ["a"], waterGlasses: 8 },
      [],
      "2026-12-26",
    );
    expect(r.elapsed).toBe(0);
    expect(r.logged).toBe(0);
    expect(r.avgWater).toBeNull();
  });
});

describe("diet library", () => {
  it("has Hindi for every line and real tips and slots", () => {
    for (const t of DIET_TEMPLATES) {
      expect(t.titleHi, t.key).toBeTruthy();
      expect(t.noteHi, t.key).toBeTruthy();
      for (const m of t.meals) {
        expect(mealSlot(m.slot), `${t.key}/${m.slot}`).toBeTruthy();
        expect(m.vegHi, `${t.key}/${m.slot}`).toBeTruthy();
        if (m.nonveg) expect(m.nonvegHi, `${t.key}/${m.slot}`).toBeTruthy();
      }
      for (const k of t.avoid)
        expect(foodTip(k)?.kind, `${t.key}/${k}`).toBe("avoid");
      for (const k of t.enjoy)
        expect(foodTip(k)?.kind, `${t.key}/${k}`).toBe("enjoy");
    }
    expect(new Set(FOOD_TIPS.map((t) => t.key)).size).toBe(FOOD_TIPS.length);
  });
  it("gives egg plans only egg dishes", () => {
    const t = dietTemplate("diabetes")!;
    const veg = templateMeals(t, "veg");
    const egg = templateMeals(t, "egg");
    const nonveg = templateMeals(t, "nonveg");
    expect(veg.find((m) => m.slot === "lunch")!.text).toMatch(/dal/);
    expect(egg.find((m) => m.slot === "breakfast")!.text).toMatch(/egg/);
    expect(egg.find((m) => m.slot === "lunch")!.text).not.toMatch(/chicken/);
    expect(nonveg.find((m) => m.slot === "lunch")!.text).toMatch(/chicken/);
    expect(veg[0]!.time).toBe("06:30");
  });
});
