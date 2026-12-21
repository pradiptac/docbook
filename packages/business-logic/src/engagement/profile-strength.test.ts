import { describe, expect, it } from "vitest";
import { clinicStrengthItems, isProfileNudgeWindow, profileNudgeDue, topMissing } from "./profile-strength";
import { doctorStrengthItems, scoreProfile } from "./insights";

const emptyClinic = {
  logoObjectKey: null,
  description: null,
  contactPhone: null,
  contactEmail: null,
  verificationStatus: "PENDING",
  branchesWithAddress: 0,
  activeDoctors: 0,
  doctorsWithHours: 0,
  unrepliedReviews: 0,
};

describe("clinic strength", () => {
  it("weights add up to 100", () => {
    expect(clinicStrengthItems(emptyClinic).reduce((s, i) => s + i.weight, 0)).toBe(100);
  });
  it("scores a complete clinic at 100", () => {
    const items = clinicStrengthItems({
      ...emptyClinic,
      logoObjectKey: "k",
      description: "x".repeat(80),
      contactEmail: "a@b.in",
      verificationStatus: "APPROVED",
      branchesWithAddress: 1,
      activeDoctors: 2,
      doctorsWithHours: 1,
    });
    expect(scoreProfile(items)).toBe(100);
  });
  it("only counts the reply item when nothing is waiting", () => {
    expect(scoreProfile(clinicStrengthItems(emptyClinic))).toBe(10);
    expect(scoreProfile(clinicStrengthItems({ ...emptyClinic, unrepliedReviews: 1 }))).toBe(0);
  });
});

describe("doctor strength", () => {
  it("keeps the original checklist", () => {
    const items = doctorStrengthItems(
      {
        photoObjectKey: null,
        bio: null,
        consultationFeePaise: null,
        weeklyAvailability: null,
        languages: [],
        verificationStatus: "PENDING",
        _count: { specialities: 0, qualifications: 0, locations: 0, associations: 0 },
      },
      0,
    );
    expect(items.map((i) => i.key)).toEqual(["photo", "bio", "speciality", "qualification", "fee", "where", "hours", "languages", "verified", "replies"]);
    expect(scoreProfile(items)).toBe(5);
    expect(topMissing(items).map((i) => i.key)).toEqual(["photo", "where", "bio"]);
  });
});

describe("nudge timing", () => {
  const now = new Date("2026-12-24T05:00:00Z"); // Thursday 10:30 IST
  it("runs Thursday 10 am–1 pm IST", () => {
    expect(isProfileNudgeWindow(now)).toBe(true);
    expect(isProfileNudgeWindow(new Date("2026-12-24T08:00:00Z"))).toBe(false);
    expect(isProfileNudgeWindow(new Date("2026-12-23T05:00:00Z"))).toBe(false);
  });
  it("respects digest opt-out and the 6-day gap", () => {
    expect(profileNudgeDue(null, now)).toBe(true);
    expect(profileNudgeDue({ digestEmail: false, lastProfileNudgeAt: null }, now)).toBe(false);
    expect(profileNudgeDue({ digestEmail: true, lastProfileNudgeAt: new Date(now.getTime() - 5 * 86_400_000) }, now)).toBe(false);
    expect(profileNudgeDue({ digestEmail: true, lastProfileNudgeAt: new Date(now.getTime() - 7 * 86_400_000) }, now)).toBe(true);
  });
});
