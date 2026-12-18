import { describe, expect, it } from "vitest";
import { fmtDate, fmtDateTime, fmtTime, getStatusMeta } from "@/lib/status";

/** 11:00 UTC = 16:30 IST on 18 Dec 2026. */
const AT = "2026-12-18T11:00:00.000Z";

describe("IST date formatters", () => {
  it("formats a datetime in Asia/Kolkata", () => {
    expect(fmtDateTime(AT)).toBe("18 Dec 2026, 4:30 pm");
    expect(fmtDateTime(new Date(AT))).toBe("18 Dec 2026, 4:30 pm");
    expect(fmtDateTime(Date.parse(AT))).toBe("18 Dec 2026, 4:30 pm");
  });

  it("formats a calendar date and a clock time in Asia/Kolkata", () => {
    expect(fmtDate(AT)).toBe("18 Dec 2026");
    expect(fmtTime(AT)).toBe("4:30 pm");
  });

  it("renders an em dash for empty or unparseable values", () => {
    expect(fmtDateTime(null)).toBe("—");
    expect(fmtDate(undefined)).toBe("—");
    expect(fmtTime("not-a-date")).toBe("—");
  });
});

describe("getStatusMeta", () => {
  it("uses one entry for statuses that tickets and workflow share", () => {
    expect(getStatusMeta("OPEN")).toEqual({ label: "Open", tone: "warning" });
    expect(getStatusMeta("IN_PROGRESS")).toEqual({
      label: "In progress",
      tone: "info",
    });
    expect(getStatusMeta("RESOLVED")).toEqual({
      label: "Resolved",
      tone: "success",
    });
    expect(getStatusMeta("CLOSED")).toEqual({
      label: "Closed",
      tone: "neutral",
    });
    expect(getStatusMeta("SUBMITTED").label).toBe("Submitted");
  });
});
