import { describe, expect, it } from "vitest";
import { splitJoinHeadline } from "./join-pages";
import { validateSettingValue } from "./service";

describe("join page settings", () => {
  it("splits the coloured words out of a headline", () => {
    expect(splitJoinHeadline("Fill your calendar, *not your phone line*.")).toEqual([
      { text: "Fill your calendar, ", accent: false },
      { text: "not your phone line", accent: true },
      { text: ".", accent: false },
    ]);
    expect(splitJoinHeadline("Plain")).toEqual([{ text: "Plain", accent: false }]);
  });
  it("checks values before saving", () => {
    expect(validateSettingValue("join.doctor_theme", "teal")).toBeNull();
    expect(validateSettingValue("join.clinic_theme", "neon")).toMatch(/colour/);
    expect(validateSettingValue("join.doctor_headline", "Odd *stars")).toMatch(/pair/);
    expect(validateSettingValue("join.doctor_stats", "10 min | to set up\nFree | to start")).toBeNull();
    expect(validateSettingValue("join.doctor_stats", "no bar here")).toMatch(/figure \| label/);
    expect(validateSettingValue("join.clinic_chips", "a\nb\nc\nd\ne\nf")).toMatch(/5/);
  });
});
