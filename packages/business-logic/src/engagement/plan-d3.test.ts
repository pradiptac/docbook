import { describe, expect, it } from "vitest";
import {
  fillReply,
  morningBriefLine,
  parseVital,
  trendOf,
  type MorningBrief,
} from "./doctor-tools";

describe("quick replies", () => {
  it("fills in the first name and the doctor", () => {
    expect(
      fillReply("Hello {patient}, from {doctor}", {
        patient: "Asha Rao",
        doctor: "Dr Mehta",
      }),
    ).toBe("Hello Asha, from Dr Mehta");
    expect(fillReply("Hello {patient}", { patient: null })).toBe("Hello there");
  });
});

describe("patient progress", () => {
  it("reads vitals the way they are typed in a visit note", () => {
    expect(parseVital("124/82")).toEqual({ value: 124, value2: 82 });
    expect(parseVital("72.5 kg")).toEqual({ value: 72.5, value2: null });
    expect(parseVital("")).toBeNull();
    expect(parseVital(null)).toBeNull();
  });

  it("calls a change better, worse or steady", () => {
    expect(trendOf("bp", 150, 132)).toBe("better");
    expect(trendOf("bp", 128, 131)).toBe("steady");
    expect(trendOf("sugar", 110, 160)).toBe("worse");
    expect(trendOf("spo2", 92, 97)).toBe("better");
    expect(trendOf("pulse", 70, 90)).toBeNull();
    // Weight needs the patient's own goal to say which way is better.
    expect(trendOf("weight", 90, 84)).toBeNull();
    expect(trendOf("weight", 90, 84, 78)).toBe("better");
    expect(trendOf("weight", 60, 55, 65)).toBe("worse");
  });
});

describe("morning brief notice", () => {
  const base: MorningBrief = {
    date: "2026-12-26",
    enabled: true,
    visits: 8,
    video: 1,
    newPatients: 2,
    firstAt: "2026-12-26T04:30:00.000Z",
    lastAt: "2026-12-26T12:00:00.000Z",
    attention: [
      {
        appointmentId: "a",
        at: "2026-12-26T05:00:00.000Z",
        patient: "Arjun Phonecall",
        reasons: ["x"],
      },
      {
        appointmentId: "b",
        at: "2026-12-26T06:00:00.000Z",
        patient: "Asha Rao",
        reasons: ["y"],
      },
    ],
    inbox: [
      {
        key: "messages",
        count: 3,
        label: "messages to answer",
        href: "/doctor/messages",
      },
    ],
  };

  it("sums up the day in one line", () => {
    const l = morningBriefLine(base);
    expect(l.title).toBe("Your day: 8 visits from 10:00 am");
    expect(l.body).toBe(
      "2 need a look first (Arjun, Asha) · 2 new patients · 3 messages to answer.",
    );
  });

  it("says so when nothing needs attention", () => {
    const l = morningBriefLine({
      ...base,
      visits: 1,
      attention: [],
      newPatients: 0,
      inbox: [],
    });
    expect(l.title).toBe("Your day: 1 visit from 10:00 am");
    expect(l.body).toBe("Nothing needs your attention before you start.");
  });
});
