import { describe, expect, it } from "vitest";
import {
  bmiOf,
  normaliseCode,
  readingFlags,
  sessionToday,
  sugarLevel,
  validateCampReading,
} from "./camp-day";

describe("Plan K2: camp day", () => {
  it("bands sugar by when it was taken", () => {
    expect(sugarLevel(95, "fasting")).toBe("normal");
    expect(sugarLevel(110, "fasting")).toBe("raised");
    expect(sugarLevel(126, "fasting")).toBe("high");
    expect(sugarLevel(130, "random")).toBe("normal");
    expect(sugarLevel(160, "after_meal")).toBe("raised");
    expect(sugarLevel(200, "random")).toBe("high");
    expect(sugarLevel(65, "random")).toBe("low");
  });

  it("works out BMI to one decimal place", () => {
    expect(bmiOf(170, 72)).toBe(24.9);
    expect(bmiOf(160, 45)).toBe(17.6);
  });

  it("flags only readings outside the usual range, calmly", () => {
    expect(
      readingFlags({
        systolic: 118,
        diastolic: 76,
        sugar: 92,
        sugarContext: "fasting",
        bmi: 22,
      }),
    ).toEqual([]);
    const f = readingFlags({
      systolic: 150,
      diastolic: 95,
      sugar: 210,
      sugarContext: "random",
      bmi: 27,
    });
    expect(f.map((x) => `${x.kind}:${x.tone}`)).toEqual([
      "bp:2",
      "sugar:2",
      "bmi:1",
    ]);
    expect(f.every((x) => !/danger|alarm|urgent/i.test(x.label))).toBe(true);
    expect(readingFlags({ systolic: 125, diastolic: 82 })[0]).toMatchObject({
      kind: "bp",
      tone: 1,
    });
  });

  it("finds today's session in India time", () => {
    const sessions = [
      {
        id: "a1b2",
        startsAt: "2027-01-03T03:30:00.000Z",
        endsAt: "2027-01-03T07:30:00.000Z",
      },
      {
        id: "c3d4",
        startsAt: "2027-01-10T03:30:00.000Z",
        endsAt: "2027-01-10T07:30:00.000Z",
      },
    ];
    // 10 Jan, 00:30 India time is still 9 Jan in UTC.
    expect(
      sessionToday(sessions, new Date("2027-01-09T19:00:00.000Z"))?.id,
    ).toBe("c3d4");
    expect(
      sessionToday(sessions, new Date("2027-01-05T06:00:00.000Z")),
    ).toBeNull();
    // A session running across midnight still counts after midnight.
    expect(
      sessionToday(
        [
          {
            id: "late",
            startsAt: "2027-01-05T18:00:00.000Z",
            endsAt: "2027-01-05T19:30:00.000Z",
          },
        ],
        new Date("2027-01-05T18:45:00.000Z"),
      )?.id,
    ).toBe("late");
  });

  it("reads a code as typed or scanned", () => {
    expect(normaliseCode(" x2s v5s ")).toBe("X2SV5S");
    expect(normaliseCode("https://example.com/check-in?code=ab12cd")).toBe(
      "AB12CD",
    );
  });

  it("checks readings typed at the desk", () => {
    expect(
      validateCampReading({
        systolic: 130,
        diastolic: 85,
        sugar: "140",
        consent: true,
      }),
    ).toMatchObject({
      systolic: 130,
      diastolic: 85,
      sugar: 140,
      sugarContext: "random",
      consent: true,
    });
    expect(() => validateCampReading({ systolic: 130 })).toThrow(
      /both BP numbers/,
    );
    expect(() => validateCampReading({ systolic: 80, diastolic: 90 })).toThrow(
      /bigger/,
    );
    expect(() => validateCampReading({})).toThrow(/at least one/);
    expect(() => validateCampReading({ weightKg: 900 })).toThrow(/between/);
    expect(
      validateCampReading({ heightCm: "165.27", weightKg: 60 }).heightCm,
    ).toBe(165.3);
  });
});
