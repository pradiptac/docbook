import { describe, expect, it } from "vitest";
import {
  buildEventIcs,
  eventSlug,
  eventWhenLabel,
  seatsLeft,
  sessionLabel,
  sessionReminderTimes,
  validateEventInput,
} from "./health-events";
import { istLabel } from "./procedures";

const now = new Date("2026-12-25T06:00:00Z");
const base = {
  kind: "camp",
  topic: "diabetes",
  title: "Free diabetes screening camp",
  summary: "Free sugar and BP check with a doctor's advice.",
  details:
    "Come fasting if you can. A doctor will explain your results and what to do next.",
  venue: "Community hall, MG Road",
  city: "  pune ",
  seats: "40",
  sessions: [
    {
      startsAt: "2027-01-09T09:00:00+05:30",
      endsAt: "2027-01-09T13:00:00+05:30",
    },
  ],
};

describe("event input", () => {
  it("tidies a valid camp", () => {
    const e = validateEventInput(base, now);
    expect(e.seats).toBe(40);
    expect(e.feeInr).toBe(0);
    expect(e.city).toBe("pune");
    expect(e.sessions).toHaveLength(1);
    expect(e.sessions[0]!.startsAt).toBe("2027-01-09T03:30:00.000Z");
  });
  it("labels sessions in IST with dd/mm/yyyy", () => {
    const e = validateEventInput(base, now);
    expect(sessionLabel(e.sessions[0]!)).toBe(
      "Sat, 09/01/2027 · 9:00 am – 1:00 pm",
    );
    expect(eventWhenLabel(e.sessions)).toBe(
      "Sat, 09/01/2027 · 9:00 am – 1:00 pm",
    );
  });
  it("allows several sessions only for a class series, sorted, without overlaps", () => {
    const sessions = [
      {
        startsAt: "2027-01-16T10:00:00+05:30",
        endsAt: "2027-01-16T11:00:00+05:30",
      },
      {
        startsAt: "2027-01-09T10:00:00+05:30",
        endsAt: "2027-01-09T11:00:00+05:30",
      },
    ];
    expect(() => validateEventInput({ ...base, sessions }, now)).toThrow(
      /class series/,
    );
    const c = validateEventInput({ ...base, kind: "class", sessions }, now);
    expect(c.sessions[0]!.startsAt < c.sessions[1]!.startsAt).toBe(true);
    expect(eventWhenLabel(c.sessions)).toBe(
      "2 sessions from Sat, 09/01/2027 · 10:00 am",
    );
    expect(() =>
      validateEventInput(
        {
          ...base,
          kind: "class",
          sessions: [
            sessions[1],
            {
              startsAt: "2027-01-09T10:30:00+05:30",
              endsAt: "2027-01-09T12:00:00+05:30",
            },
          ],
        },
        now,
      ),
    ).toThrow(/overlap/);
  });
  it("rejects bad times, seats and map links", () => {
    const end = {
      startsAt: "2027-01-09T13:00:00+05:30",
      endsAt: "2027-01-09T09:00:00+05:30",
    };
    expect(() => validateEventInput({ ...base, sessions: [end] }, now)).toThrow(
      /after the start/,
    );
    const past = {
      startsAt: "2026-12-01T09:00:00+05:30",
      endsAt: "2026-12-01T10:00:00+05:30",
    };
    expect(() =>
      validateEventInput({ ...base, sessions: [past] }, now),
    ).toThrow(/future/);
    expect(() => validateEventInput({ ...base, seats: 0 }, now)).toThrow(
      /Seats/,
    );
    expect(() =>
      validateEventInput({ ...base, mapUrl: "javascript:alert(1)" }, now),
    ).toThrow(/https/);
    expect(() => validateEventInput({ ...base, kind: "party" }, now)).toThrow(
      /kind/,
    );
  });
  it("keeps given session ids so reminders are not repeated", () => {
    const e = validateEventInput(
      { ...base, sessions: [{ ...base.sessions[0], id: "abc123" }] },
      now,
    );
    expect(e.sessions[0]!.id).toBe("abc123");
  });
});

describe("event helpers", () => {
  it("makes a readable slug", () => {
    expect(eventSlug("Free Diabetes Camp!", "Pune", "k7p2")).toBe(
      "free-diabetes-camp-pune-k7p2",
    );
  });
  it("counts free seats", () => {
    expect(seatsLeft(40, 12)).toBe(28);
    expect(seatsLeft(10, 12)).toBe(0);
  });
  it("reminds at 6 pm the evening before and 2 hours before", () => {
    const t = sessionReminderTimes(new Date("2027-01-09T03:30:00Z"));
    expect(istLabel(t.eve)).toBe("6:00 pm, 08/01/2027");
    expect(istLabel(t.soon)).toBe("7:00 am, 09/01/2027");
  });
  it("builds a calendar file with one entry per session", () => {
    const ics = buildEventIcs(
      {
        slug: "x-pune-ab12",
        title: "Antenatal class",
        venue: "Hall, MG Road",
        city: "Pune",
        summary: "Six weeks",
        mapUrl: null,
        hostName: "Dr Meera",
      },
      [
        {
          id: "a1b2",
          startsAt: "2027-01-09T04:30:00.000Z",
          endsAt: "2027-01-09T05:30:00.000Z",
          topic: "Eating well",
        },
        {
          id: "c3d4",
          startsAt: "2027-01-16T04:30:00.000Z",
          endsAt: "2027-01-16T05:30:00.000Z",
        },
      ],
      now,
    );
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("SUMMARY:Antenatal class (session 1 of 2)");
    expect(ics).toContain("DTSTART:20270109T043000Z");
    expect(ics).toContain("LOCATION:Hall\\, MG Road\\, Pune");
  });
});
