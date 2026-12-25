import { describe, expect, it } from "vitest";
import {
  cabinetStatus,
  medicineKey,
  parseExpiry,
  sameMedicine,
} from "./home-cabinet";

describe("medicine names", () => {
  it("drops strength and pack words", () => {
    expect(medicineKey("Dolo 650 Tab")).toBe("dolo");
    expect(medicineKey("DOLO-650 tablets")).toBe("dolo");
    expect(medicineKey("Paracetamol 500mg")).toBe("paracetamol");
    expect(medicineKey("Benadryl Syrup 100 ml")).toBe("benadryl");
  });

  it("matches the same medicine and its variants", () => {
    expect(sameMedicine("Dolo 650", "dolo-650 tab")).toBe(true);
    expect(sameMedicine("Crocin Advance", "Crocin 500")).toBe(true);
    expect(sameMedicine("Pan D", "Pan 40")).toBe(false); // short first word: needs the whole name
    expect(sameMedicine("Pan D", "PAN-D capsules")).toBe(true);
    expect(sameMedicine("Dolo 650", "Calpol 650")).toBe(false);
    expect(sameMedicine("650 mg", "650")).toBe(false);
  });
});

describe("expiry", () => {
  it("treats month/year as usable through the end of that month", () => {
    expect(parseExpiry("2027-03")?.toISOString().slice(0, 10)).toBe(
      "2027-04-01",
    );
    expect(parseExpiry("2027-12")?.toISOString().slice(0, 10)).toBe(
      "2028-01-01",
    );
    expect(parseExpiry("2027-03-15")?.toISOString().slice(0, 10)).toBe(
      "2027-03-16",
    );
    expect(parseExpiry("")).toBeNull();
    expect(parseExpiry(null)).toBeNull();
  });

  it("rejects nonsense", () => {
    expect(() => parseExpiry("2027-13")).toThrow();
    expect(() => parseExpiry("2027-02-30")).toThrow();
    expect(() => parseExpiry("03/2027")).toThrow();
    expect(() => parseExpiry(2027)).toThrow();
  });

  it("says expired, soon or fine against today in India", () => {
    const now = new Date("2027-03-20T06:00:00Z");
    expect(cabinetStatus(parseExpiry("2027-02"), now).status).toBe("expired");
    expect(cabinetStatus(parseExpiry("2027-03"), now)).toEqual({
      status: "soon",
      daysLeft: 12,
    });
    expect(cabinetStatus(parseExpiry("2027-12"), now).status).toBe("ok");
    expect(cabinetStatus(null, now)).toEqual({
      status: "unknown",
      daysLeft: null,
    });
    // The last usable day itself is still fine; the next day is expired.
    expect(cabinetStatus(parseExpiry("2027-03-20"), now).status).toBe("soon");
    expect(cabinetStatus(parseExpiry("2027-03-19"), now).status).toBe(
      "expired",
    );
  });
});
