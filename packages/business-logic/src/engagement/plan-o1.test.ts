import { describe, expect, it } from "vitest";
import {
  BREATHE_TECHNIQUE,
  BREATHE_ZONE_TEXT,
  breatheControl,
  breatheWeek,
  breatheZone,
  peakFlowZones,
} from "./breathe";

const base = {
  feel: "fine",
  relieverPuffs: 0,
  nightWaking: false,
  peakFlow: null,
  bestPeakFlow: 400,
  redFlags: [] as string[],
};

describe("Plan O1: breathing companion", () => {
  it("puts a fine day in green and a tight chest, night waking or many puffs in amber", () => {
    expect(breatheZone(base)).toBe("green");
    expect(breatheZone({ ...base, feel: "tight" })).toBe("amber");
    expect(breatheZone({ ...base, nightWaking: true })).toBe("amber");
    expect(breatheZone({ ...base, relieverPuffs: 3 })).toBe("green");
    expect(breatheZone({ ...base, relieverPuffs: 4 })).toBe("amber");
  });

  it("uses peak flow against the best reading, and any danger sign means red", () => {
    expect(peakFlowZones(400)).toEqual({ amber: 320, red: 200 });
    expect(peakFlowZones(null)).toBeNull();
    expect(breatheZone({ ...base, peakFlow: 330 })).toBe("green");
    expect(breatheZone({ ...base, peakFlow: 319 })).toBe("amber");
    expect(breatheZone({ ...base, peakFlow: 199 })).toBe("red");
    expect(breatheZone({ ...base, peakFlow: 199, bestPeakFlow: null })).toBe(
      "green",
    );
    expect(breatheZone({ ...base, redFlags: ["hard_to_talk"] })).toBe("red");
  });

  it("scores the monthly check the GINA way", () => {
    expect(breatheControl(0)).toBe("well");
    expect(breatheControl(1)).toBe("partly");
    expect(breatheControl(2)).toBe("partly");
    expect(breatheControl(3)).toBe("poor");
    expect(breatheControl(4)).toBe("poor");
  });

  it("sums the last 7 days and ignores older ones", () => {
    const d = (day: string, zone: string, puffs: number, night = false) => ({
      day,
      zone,
      relieverPuffs: puffs,
      nightWaking: night,
    });
    const w = breatheWeek(
      [
        d("2026-12-26", "green", 0),
        d("2026-12-25", "amber", 2, true),
        d("2026-12-22", "amber", 1),
        d("2026-12-20", "red", 6),
        d("2026-12-19", "red", 8),
      ],
      "2026-12-26",
    );
    expect(w).toEqual({
      logged: 4,
      green: 1,
      amber: 2,
      red: 1,
      relieverDays: 3,
      relieverPuffs: 9,
      nights: 1,
    });
  });

  it("has English and Hindi for every zone step and technique step", () => {
    for (const z of Object.values(BREATHE_ZONE_TEXT))
      expect(z.steps.length).toBe(z.stepsHi.length);
    for (const steps of Object.values(BREATHE_TECHNIQUE))
      for (const s of steps) expect(s.textHi.length).toBeGreaterThan(0);
  });
});
