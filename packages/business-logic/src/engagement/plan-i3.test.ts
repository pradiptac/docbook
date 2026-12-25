import { describe, expect, it } from "vitest";
import {
  BUILTIN_ALERTS,
  CHECKUP_ITEMS,
  alertLive,
  checkupsFor,
  daysToBirthday,
  isBirthday,
  momentAge,
  nextDueYear,
} from "./moments";

const keys = (age: number, sex: string | null) =>
  checkupsFor(age, sex).map((i) => i.key);

describe("moments that matter", () => {
  it("works out age", () => {
    expect(momentAge("1990-12-26", "2026-12-25")).toBe(35);
    expect(momentAge("1990-12-25", "2026-12-25")).toBe(36);
  });

  it("matches check-ups to age and sex", () => {
    expect(keys(5, "female")).toEqual(["growth", "dental"]);
    expect(keys(28, "female")).toContain("cervical");
    expect(keys(28, "male")).not.toContain("cervical");
    expect(keys(28, null)).not.toContain("cervical");
    expect(keys(52, "male")).toEqual(
      expect.arrayContaining(["bp", "sugar", "lipids", "eyes", "colon"]),
    );
    expect(keys(70, "female")).toEqual(
      expect.arrayContaining(["bone", "flu", "hearing"]),
    );
    expect(keys(70, "female")).not.toContain("cervical");
  });

  it("works out when a check-up is next due", () => {
    expect(nextDueYear({ everyYears: 3 }, null, 2026)).toBe(2026);
    expect(nextDueYear({ everyYears: 3 }, 2025, 2026)).toBe(2028);
    expect(nextDueYear({ everyYears: 1 }, 2026, 2026)).toBe(2027);
    expect(nextDueYear({ everyYears: 1 }, 2020, 2026)).toBe(2026);
  });

  it("finds birthdays, with 29 February on 28 February", () => {
    expect(isBirthday("1990-12-25", "2026-12-25")).toBe(true);
    expect(isBirthday("2000-02-29", "2027-02-28")).toBe(true);
    expect(isBirthday("2000-02-29", "2028-02-28")).toBe(false);
    expect(daysToBirthday("2019-12-28", "2026-12-25")).toBe(3);
    expect(daysToBirthday("2019-12-25", "2026-12-25")).toBe(0);
  });

  it("shows alerts by month, city and dates", () => {
    const base = {
      active: true,
      cities: [] as string[],
      months: [12, 1],
      startsOn: null,
      endsOn: null,
    };
    expect(alertLive(base, null, "2026-12-25")).toBe(true);
    expect(alertLive(base, null, "2026-06-25")).toBe(false);
    expect(
      alertLive({ ...base, cities: ["delhi"] }, "Delhi ", "2026-12-25"),
    ).toBe(true);
    expect(
      alertLive({ ...base, cities: ["delhi"] }, "Pune", "2026-12-25"),
    ).toBe(false);
    expect(alertLive({ ...base, cities: ["delhi"] }, null, "2026-12-25")).toBe(
      false,
    );
    expect(
      alertLive(
        {
          ...base,
          months: [],
          startsOn: new Date("2026-12-20"),
          endsOn: new Date("2026-12-24"),
        },
        null,
        "2026-12-25",
      ),
    ).toBe(false);
    expect(alertLive({ ...base, active: false }, null, "2026-12-25")).toBe(
      false,
    );
  });

  it("has Hindi for every check-up and alert", () => {
    for (const i of CHECKUP_ITEMS) expect(i.titleHi && i.whyHi).toBeTruthy();
    for (const a of BUILTIN_ALERTS) expect(a.titleHi && a.bodyHi).toBeTruthy();
  });
});
