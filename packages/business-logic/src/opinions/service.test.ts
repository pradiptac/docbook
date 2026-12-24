import { describe, expect, it } from "vitest";
import { splitOpinionFee } from "./service";
import { bandOf, scoreOf } from "../engagement/family-score";

describe("splitOpinionFee", () => {
  it("splits by the doctor's share and keeps the total", () => {
    expect(splitOpinionFee(80_000, 80)).toEqual({
      doctorSharePaise: 64_000,
      platformFeePaise: 16_000,
    });
    const s = splitOpinionFee(99_999, 75);
    expect(s.doctorSharePaise + s.platformFeePaise).toBe(99_999);
  });
  it("clamps the percentage", () => {
    expect(splitOpinionFee(10_000, 150).doctorSharePaise).toBe(10_000);
    expect(splitOpinionFee(10_000, -5).doctorSharePaise).toBe(0);
  });
});

describe("family score", () => {
  it("counts only the checks that apply, with half credit", () => {
    expect(
      scoreOf([
        { weight: 30, earned: 1 },
        { weight: 15, earned: 0.5 },
        { weight: 10, earned: 0 },
      ]),
    ).toBe(68);
    expect(scoreOf([])).toBe(0);
  });
  it("bands the score", () => {
    expect([bandOf(80), bandOf(79), bandOf(50), bandOf(49)]).toEqual([
      "good",
      "fair",
      "fair",
      "low",
    ]);
  });
});
