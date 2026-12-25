import { describe, expect, it } from "vitest";
import { buildVisitIcs, icsEscape, icsFold, icsStamp } from "./calendar";
import { REVIEW_VERDICTS } from "./report-reviews";

describe("add to calendar", () => {
  const visit = {
    id: "appt1",
    startsAt: new Date("2026-12-28T04:30:00Z"),
    endsAt: new Date("2026-12-28T04:45:00Z"),
    doctorName: "Dr Meera Rao",
    patientName: "Arjun",
    video: false,
    placeName: "Sunrise Clinic, Salt Lake",
    address: "12 Park Road, Kolkata, 700091",
    mapsUrl: "https://www.google.com/maps/dir/?api=1&destination=22.5,88.3",
    tokenNumber: 7,
  };

  it("writes a valid event in UTC with a 2-hour reminder", () => {
    const ics = buildVisitIcs(visit, new Date("2026-12-25T00:00:00Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261228T043000Z");
    expect(ics).toContain("DTEND:20261228T044500Z");
    expect(ics).toContain("UID:visit-appt1@docbook");
    expect(ics).toContain("SUMMARY:Visit with Dr Meera Rao");
    expect(ics).toContain("TRIGGER:-PT2H");
    // Commas in the address are escaped.
    expect(ics.replace(/\r\n /g, "")).toContain(
      "LOCATION:Sunrise Clinic\\, Salt Lake\\, 12 Park Road\\, Kolkata\\, 700091",
    );
    expect(ics.replace(/\r\n /g, "")).toContain("Token: 7");
  });

  it("marks video visits and gives a 15-minute event when the end is missing", () => {
    const ics = buildVisitIcs({
      ...visit,
      video: true,
      endsAt: visit.startsAt,
    });
    expect(ics).toContain("SUMMARY:Visit with Dr Meera Rao (video)");
    expect(ics).toContain("DTEND:20261228T044500Z");
    expect(ics).toContain("LOCATION:Video consult");
  });

  it("keeps every line within 75 bytes", () => {
    const ics = buildVisitIcs({ ...visit, placeName: "क्लिनिक ".repeat(20) });
    for (const line of ics.split("\r\n"))
      expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });

  it("escapes and stamps", () => {
    expect(icsEscape("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
    expect(icsStamp(new Date("2026-01-02T03:04:05.678Z"))).toBe(
      "20260102T030405Z",
    );
    expect(
      icsFold("x".repeat(80))
        .split("\r\n ")
        .map((l) => l.length),
    ).toEqual([75, 5]);
  });
});

describe("report reviews", () => {
  it("offers four plain verdicts", () => {
    expect(Object.keys(REVIEW_VERDICTS)).toEqual([
      "normal",
      "discuss",
      "change_medicine",
      "repeat_test",
    ]);
  });
});
