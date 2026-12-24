import { describe, expect, it } from "vitest";
import { attendanceState, deskTotals } from "./day-ops";

// 09:00 IST = 03:30 UTC
const at = (hh: number, mm: number) =>
  new Date(Date.UTC(2026, 11, 24, hh - 5, mm - 30));
const shift = [{ startMin: 9 * 60, endMin: 17 * 60 }];

describe("attendanceState", () => {
  it("on time within 10 minutes, late after", () => {
    expect(attendanceState(shift, at(9, 8), true, 600, false)).toEqual({
      state: "on_time",
      lateMin: 0,
    });
    expect(attendanceState(shift, at(9, 25), true, 600, false)).toEqual({
      state: "late",
      lateMin: 25,
    });
  });
  it("absent once the grace has passed, upcoming before", () => {
    expect(attendanceState(shift, null, true, 9 * 60 + 5, false).state).toBe(
      "upcoming",
    );
    expect(attendanceState(shift, null, true, 9 * 60 + 11, false).state).toBe(
      "absent",
    );
    expect(attendanceState(shift, null, false, 0, true).state).toBe("absent");
  });
  it("checked in without a shift, or off", () => {
    expect(attendanceState([], at(10, 0), true, 600, false).state).toBe(
      "not_rostered",
    );
    expect(attendanceState([], null, true, 600, false).state).toBe("off");
  });
});

describe("deskTotals", () => {
  it("adds by method", () => {
    expect(
      deskTotals([
        { amountPaise: 50000, method: "CASH" },
        { amountPaise: 30000, method: "UPI" },
        { amountPaise: 20000, method: "CASH" },
        { amountPaise: 9900, method: "CARD" },
      ]),
    ).toEqual({
      cashPaise: 70000,
      upiPaise: 30000,
      cardPaise: 9900,
    });
  });
});
