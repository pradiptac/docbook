import { describe, expect, it } from "vitest";
import { isShownTwice, planDay, planTime, zoneLabel, zoneName } from "./zone-time";

describe("times of a trip plan", () => {
  it("shows the day as dd/mm/yyyy and the time of the place", () => {
    expect(planDay("2026-12-18T10:30")).toBe("Fri, 18/12/2026");
    expect(["00:05", "11:59", "12:00", "23:30"].map((t) => planTime(`2026-12-18T${t}`))).toEqual(["12:05 am", "11:59 am", "12:00 pm", "11:30 pm"]);
  });

  it("names the zone with the offset of that day", () => {
    expect(zoneName("2027-01-10T19:30:00Z", "Asia/Dubai")).toBe("Dubai, GMT+4");
    expect(zoneName("2027-01-10T19:30:00Z", "Asia/Kolkata")).toBe("Kolkata, GMT+5:30");
    expect(zoneName("2027-07-10T19:30:00Z", "Europe/London")).toBe("London, GMT+1");
    expect(zoneLabel("America/Argentina/Buenos_Aires")).toBe("Buenos Aires (America)");
  });

  it("asks which one only for an hour that comes twice", () => {
    expect(isShownTwice("2027-10-31T01:30", "Europe/London")).toBe(true);
    expect(isShownTwice("2027-10-31T02:30", "Europe/London")).toBe(false);
    expect(isShownTwice("2027-03-28T01:30", "Europe/London")).toBe(false);
    expect(isShownTwice("2027-10-31T01:30", "Asia/Kolkata")).toBe(false);
  });
});
