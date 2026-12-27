import { describe, expect, it } from "vitest";
import {
  canMoveTourismCase,
  isTourismCaseOpen,
  nextTourismStatuses,
  TOURISM_CASE_STATUSES,
  type TourismActor,
  type TourismStatus,
} from "./lifecycle";

/** Written out by hand, so a change to the table has to be made twice. */
const EXPECTED: Record<TourismActor, Record<TourismStatus, TourismStatus[]>> = {
  staff: {
    SUBMITTED: ["TRIAGE", "PAUSED", "CANCELLED"],
    TRIAGE: ["PROVIDER_MATCHING", "PAUSED", "CANCELLED"],
    PROVIDER_MATCHING: ["OPTIONS_READY", "PAUSED", "CANCELLED"],
    OPTIONS_READY: ["PROVIDER_MATCHING", "CONFIRMED", "PAUSED", "CANCELLED"],
    CONFIRMED: ["IN_PROGRESS", "PAUSED", "CANCELLED"],
    IN_PROGRESS: ["CLOSED", "PAUSED", "CANCELLED"],
    PAUSED: ["CANCELLED"],
    CLOSED: [],
    CANCELLED: [],
  },
  patient: {
    SUBMITTED: ["PAUSED", "CANCELLED"],
    TRIAGE: ["PAUSED", "CANCELLED"],
    PROVIDER_MATCHING: ["PAUSED", "CANCELLED"],
    OPTIONS_READY: ["CONFIRMED", "PAUSED", "CANCELLED"],
    CONFIRMED: ["PAUSED", "CANCELLED"],
    IN_PROGRESS: ["PAUSED", "CANCELLED"],
    PAUSED: ["CANCELLED"],
    CLOSED: [],
    CANCELLED: [],
  },
};

describe("medical tourism case lifecycle", () => {
  for (const actor of ["staff", "patient"] as const) {
    for (const from of TOURISM_CASE_STATUSES) {
      it(`${actor}: ${from} allows exactly ${EXPECTED[actor][from].join(", ") || "nothing"}`, () => {
        for (const to of TOURISM_CASE_STATUSES) {
          expect(
            canMoveTourismCase({ status: from }, to, actor),
            `${from} to ${to}`,
          ).toBe(EXPECTED[actor][from].includes(to));
        }
        expect(nextTourismStatuses({ status: from }, actor)).toEqual(
          EXPECTED[actor][from],
        );
      });
    }
  }

  it("resumes a paused case only to where it was", () => {
    const open = TOURISM_CASE_STATUSES.filter(
      (s) => isTourismCaseOpen(s) && s !== "PAUSED",
    );
    for (const actor of ["staff", "patient"] as const) {
      for (const pausedFrom of open) {
        const next = nextTourismStatuses(
          { status: "PAUSED", pausedFrom },
          actor,
        );
        expect(next).toEqual([pausedFrom, "CANCELLED"]);
      }
      // A bad stored value cannot reopen or loop.
      for (const pausedFrom of ["CLOSED", "PAUSED", null] as const) {
        expect(
          nextTourismStatuses({ status: "PAUSED", pausedFrom }, actor),
        ).toEqual(["CANCELLED"]);
      }
    }
  });

  it("ends at closed and cancelled only", () => {
    expect(TOURISM_CASE_STATUSES.filter((s) => !isTourismCaseOpen(s))).toEqual([
      "CLOSED",
      "CANCELLED",
    ]);
  });
});
