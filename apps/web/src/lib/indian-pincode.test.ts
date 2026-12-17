import { describe, expect, it } from "vitest";
import {
  lookupIndianPincode,
  matchCatalogState,
  normalizeStateKey,
} from "@/lib/indian-pincode";

const CATALOG = [
  { name: "Karnataka" },
  { name: "Delhi" },
  { name: "Maharashtra" },
  { name: "Tamil Nadu" },
  { name: "Puducherry" },
  { name: "Andaman and Nicobar Islands" },
  { name: "Dadra and Nagar Haveli and Daman and Diu" },
  { name: "Odisha" },
];

describe("normalizeStateKey", () => {
  it("strips the/case/punctuation", () => {
    expect(normalizeStateKey("THE DADRA AND NAGAR HAVELI")).toBe(
      "dadraandnagarhaveli",
    );
    expect(normalizeStateKey("Tamil Nadu")).toBe("tamilnadu");
  });
});

describe("matchCatalogState", () => {
  it("matches exact and Dadra UT naming", () => {
    expect(matchCatalogState("KARNATAKA", CATALOG)).toBe("Karnataka");
    expect(
      matchCatalogState(
        "THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU",
        CATALOG,
      ),
    ).toBe("Dadra and Nagar Haveli and Daman and Diu");
  });
});

describe("lookupIndianPincode", () => {
  it("returns null for incomplete pins", () => {
    expect(lookupIndianPincode("56000", CATALOG)).toBeNull();
    expect(lookupIndianPincode("abc", CATALOG)).toBeNull();
  });

  it("uses first district as city and matches catalog state", () => {
    const result = lookupIndianPincode("560001", CATALOG);
    expect(result).toEqual({
      pinCode: "560001",
      city: "Bengaluru Urban",
      state: "Karnataka",
    });
  });

  it("fills Delhi / Mumbai / Chennai from first district", () => {
    expect(lookupIndianPincode("110001", CATALOG)?.city).toBe("New Delhi");
    expect(lookupIndianPincode("400001", CATALOG)?.state).toBe("Maharashtra");
    expect(lookupIndianPincode("600001", CATALOG)?.state).toBe("Tamil Nadu");
  });
});
