import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { breatheEarnings, breatheSummaryLine } from "./breathe-rewards";
import { familySummaryText } from "./older-care";
import { EARN_LABEL, pointsTable } from "./care-points";

const fakeDb = (days: string[], checks: { month: string; day: string }[]) =>
  ({
    breathePlan: { findUnique: async () => ({ id: "p1" }) },
    breatheDay: { findMany: async () => days.map((day) => ({ day })) },
    breatheControlCheck: { findMany: async () => checks },
  }) as unknown as PrismaClient;

describe("Plan O3: breathing rewards and family", () => {
  it("gives points for a full week of checks and each monthly check", async () => {
    // Monday 1 March 2027 to Sunday 7 March: six days noted.
    const days = ["01", "02", "03", "04", "05", "07"].map(
      (d) => `2027-03-${d}`,
    );
    const out = await breatheEarnings(
      fakeDb(days, [{ month: "2027-03", day: "2027-03-04" }]),
      "u1",
      new Date("2027-02-20T00:00:00Z"),
      new Date("2027-03-10T06:00:00Z"),
    );
    expect(out.map((e) => `${e.reason}:${e.refId}`).sort()).toEqual([
      "breatheCheck:bc:p1:2027-03",
      "breatheWeek:bw:p1:2027-03-01",
    ]);
  });

  it("gives nothing for a week with five days or one not over yet", async () => {
    const five = ["01", "02", "03", "04", "05"].map((d) => `2027-03-${d}`);
    expect(
      await breatheEarnings(
        fakeDb(five, []),
        "u1",
        new Date("2027-02-20T00:00:00Z"),
        new Date("2027-03-10T06:00:00Z"),
      ),
    ).toEqual([]);
    const six = ["08", "09", "10", "11", "12", "13"].map((d) => `2027-03-${d}`);
    expect(
      await breatheEarnings(
        fakeDb(six, []),
        "u1",
        new Date("2027-02-20T00:00:00Z"),
        new Date("2027-03-14T06:00:00Z"),
      ),
    ).toEqual([]);
  });

  it("writes the family summary line", () => {
    expect(
      breatheSummaryLine({
        logged: 20,
        green: 17,
        amber: 2,
        red: 1,
        relieverDays: 4,
      }),
    ).toBe(
      "Breathing noted on 20 days: 17 green, 2 amber, 1 red; reliever needed on 4 days.",
    );
    expect(
      breatheSummaryLine({
        logged: 1,
        green: 1,
        amber: 0,
        red: 0,
        relieverDays: 0,
      }),
    ).toBe("Breathing noted on 1 day: 1 green.");
    expect(
      breatheSummaryLine({
        logged: 0,
        green: 0,
        amber: 0,
        red: 0,
        relieverDays: 0,
      }),
    ).toBeNull();
    expect(
      familySummaryText("Asha", {
        checkinDays: null,
        checked: 0,
        unwell: 0,
        falls: [],
        safety: null,
        riskDue: false,
        riskScore: null,
        older: false,
        breathe: "Breathing noted on 1 day: 1 green.",
      }),
    ).toBe("Breathing noted on 1 day: 1 green.");
  });

  it("labels the new care point reasons", () => {
    expect(pointsTable(20).breatheWeek).toBe(5);
    expect(EARN_LABEL.breatheCheck).toBe("Monthly breathing check done");
  });
});
