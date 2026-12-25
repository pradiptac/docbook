import { describe, expect, it } from "vitest";
import {
  cleanRecovery,
  istAt,
  istDatePlus,
  recoveryDay,
  warningSigns,
} from "./procedure-recovery";
import { PROCEDURE_LIBRARY } from "./procedure-library";

const ok = { pain: 3, fever: false, bleeding: "none", swelling: "none" } as const;

describe("recovery warning signs", () => {
  it("is calm when answers are as expected", () => {
    expect(warningSigns(ok, null)).toEqual([]);
    expect(warningSigns({ ...ok, bleeding: "some", swelling: "same" }, 2)).toEqual([]);
  });
  it("flags fever, heavy bleeding and worsening swelling", () => {
    expect(warningSigns({ ...ok, fever: true }, null)).toEqual(["fever"]);
    expect(warningSigns({ ...ok, bleeding: "heavy" }, null)).toEqual(["bleeding"]);
    expect(warningSigns({ ...ok, swelling: "worse" }, null)).toEqual(["swelling"]);
  });
  it("flags severe pain, and pain that jumps by 3 or more", () => {
    expect(warningSigns({ ...ok, pain: 8 }, null)).toEqual(["pain_high"]);
    expect(warningSigns({ ...ok, pain: 6 }, 3)).toEqual(["pain_rising"]);
    expect(warningSigns({ ...ok, pain: 5 }, 3)).toEqual([]);
    expect(warningSigns({ ...ok, pain: 9 }, 2)).toEqual(["pain_high"]);
  });
});

describe("recovery days", () => {
  // procedure 26/12/2026 at 11:00 pm IST = 17:30 UTC
  const late = new Date("2026-12-26T17:30:00Z");
  it("counts IST calendar days", () => {
    expect(recoveryDay(late, new Date("2026-12-26T18:00:00Z"))).toBe(0);
    // 27/12 00:30 IST is already day 1
    expect(recoveryDay(late, new Date("2026-12-26T19:00:00Z"))).toBe(1);
    expect(recoveryDay(late, new Date("2026-12-25T10:00:00Z"))).toBe(-1);
  });
  it("gives dates as dd/mm/yyyy and IST times", () => {
    expect(istDatePlus(late, 7)).toBe("02/01/2027");
    expect(istAt(late, 1, 18 * 60).toISOString()).toBe("2026-12-27T12:30:00.000Z");
  });
});

describe("recovery settings", () => {
  it("takes the library defaults when nothing is sent", () => {
    const r = cleanRecovery({}, "minor_surgery");
    expect(r).toMatchObject({ recoveryDays: 7, reviewAfterDays: 7, reviewKind: "stitches" });
    expect(r.expect.length).toBe(2);
  });
  it("drops Hindi that no longer matches changed English", () => {
    const tpl = PROCEDURE_LIBRARY.find((t) => t.key === "minor_surgery")!;
    const expectIn = tpl.expect.map((e, i) => (i === 0 ? { ...e, text: "Mild pain is normal for two days." } : e));
    const r = cleanRecovery({ expect: expectIn }, "minor_surgery");
    expect(r.expect[0]!.textHi).toBeNull();
    expect(r.expect[1]!.textHi).toBe(tpl.expect[1]!.textHi);
  });
  it("clears the follow-up kind when there is no follow-up, and checks limits", () => {
    expect(cleanRecovery({ reviewAfterDays: "" }, "minor_surgery")).toMatchObject({ reviewAfterDays: null, reviewKind: null });
    expect(() => cleanRecovery({ recoveryDays: 45 }, "custom")).toThrow();
  });
  it("has Hindi for every ready-made recovery note", () => {
    for (const t of PROCEDURE_LIBRARY)
      for (const e of t.expect) {
        expect(e.textHi).toBeTruthy();
        expect(e.toDay).toBeLessThanOrEqual(Math.max(t.recoveryDays, 7));
      }
  });
});
