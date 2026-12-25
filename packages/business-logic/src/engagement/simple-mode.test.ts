import { describe, expect, it } from "vitest";
import { placeAndPhone, readSimpleModeBody } from "./simple-mode";

describe("simple mode", () => {
  it("picks the clinic branch number before the doctor's own place", () => {
    expect(
      placeAndPhone({
        clinicBranch: {
          name: "Indiranagar",
          contactPhone: " +91 80 4000 1234 ",
          clinic: { name: "Sunrise Clinic" },
        },
        practiceLocation: {
          name: "Home clinic",
          contactPhone: "+91 98000 00000",
        },
      }),
    ).toEqual({
      place: "Sunrise Clinic, Indiranagar",
      phone: "+91 80 4000 1234",
    });
  });

  it("does not repeat the name when the branch is called the same as the clinic", () => {
    expect(
      placeAndPhone({
        clinicBranch: {
          name: "Sunrise",
          contactPhone: null,
          clinic: { name: "Sunrise" },
        },
        practiceLocation: null,
      }),
    ).toEqual({ place: "Sunrise", phone: null });
  });

  it("falls back to the practice location, and to nothing", () => {
    expect(
      placeAndPhone({
        clinicBranch: null,
        practiceLocation: { name: "Home clinic", contactPhone: "" },
      }),
    ).toEqual({
      place: "Home clinic",
      phone: null,
    });
    expect(
      placeAndPhone({ clinicBranch: null, practiceLocation: null }),
    ).toEqual({ place: null, phone: null });
  });

  it("only accepts a true or false switch", () => {
    expect(readSimpleModeBody({ on: true })).toBe(true);
    expect(() => readSimpleModeBody({ on: "yes" })).toThrow();
  });
});
