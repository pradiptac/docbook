import { describe, expect, it } from "vitest";
import { isTourismZone, momentsOf, tourismZones, wallTime } from "./zones";

const at = (wall: string, zone: string) =>
  momentsOf(wall, zone).map((d) => d.toISOString());

describe("moments of a trip plan", () => {
  it("reads the clocks of the place", () => {
    expect(at("2027-01-10T23:30", "Asia/Dubai")).toEqual([
      "2027-01-10T19:30:00.000Z",
    ]);
    expect(at("2027-01-11T04:20", "Asia/Kolkata")).toEqual([
      "2027-01-10T22:50:00.000Z",
    ]);
    expect(wallTime(new Date("2027-01-10T22:50:00Z"), "Asia/Kolkata")).toBe(
      "2027-01-11T04:20",
    );
    expect(at("2027-01-01T00:00", "Pacific/Kiritimati")).toEqual([
      "2026-12-31T10:00:00.000Z",
    ]);
  });

  it("knows the hour the clocks skip and the one they show twice", () => {
    // London, 28/03/2027 at 1:00 and 31/10/2027 at 2:00.
    expect(at("2027-03-28T01:30", "Europe/London")).toEqual([]);
    expect(at("2027-03-28T00:59", "Europe/London")).toEqual([
      "2027-03-28T00:59:00.000Z",
    ]);
    expect(at("2027-03-28T02:00", "Europe/London")).toEqual([
      "2027-03-28T01:00:00.000Z",
    ]);
    expect(at("2027-10-31T01:30", "Europe/London")).toEqual([
      "2027-10-31T00:30:00.000Z",
      "2027-10-31T01:30:00.000Z",
    ]);
    // New York, and half an hour on Lord Howe Island.
    expect(at("2027-03-14T02:30", "America/New_York")).toEqual([]);
    expect(at("2027-11-07T01:15", "America/New_York")).toHaveLength(2);
    expect(at("2027-04-04T01:45", "Australia/Lord_Howe")).toHaveLength(2);
  });

  it("offers real zones only", () => {
    expect(tourismZones()).toEqual(
      expect.arrayContaining(["Asia/Kolkata", "Asia/Dubai", "Europe/London"]),
    );
    expect(new Set(tourismZones()).size).toBe(tourismZones().length);
    for (const zone of ["Mars/Base", "", "GMT+5", null, "asia/kolkata; x"]) {
      expect(isTourismZone(zone), String(zone)).toBe(false);
    }
  });
});
