import { describe, expect, it } from "vitest";
import { checkHomeVisit, cleanHomeVisitPincodes, homeVisitFee, modalityLabel, servesPincode } from "./home-visit";

const doctor = {
  offersHomeVisits: true,
  homeVisitFeePaise: 120_000,
  homeVisitPincodes: ["411001", "411004"],
  consultationFeePaise: 60_000,
};

describe("home visit booking rules", () => {
  it("accepts a served PIN code with an address and uses the home visit fee", () => {
    expect(checkHomeVisit(doctor, { visitAddress: "  Flat 4, Rose Villa,  MG Road ", visitPincode: "411004" })).toEqual({
      visitAddress: "Flat 4, Rose Villa, MG Road",
      visitPincode: "411004",
      feePaise: 120_000,
    });
  });

  it("falls back to the usual fee", () => {
    expect(homeVisitFee({ homeVisitFeePaise: null, consultationFeePaise: 60_000 })).toBe(60_000);
    expect(checkHomeVisit({ ...doctor, homeVisitFeePaise: null }, { visitAddress: "Flat 4, Rose Villa", visitPincode: "411001" }).feePaise).toBe(60_000);
  });

  it("refuses when the doctor does not offer home visits", () => {
    expect(() => checkHomeVisit({ ...doctor, offersHomeVisits: false }, { visitAddress: "Flat 4, Rose Villa", visitPincode: "411001" })).toThrow(
      /does not offer home visits/,
    );
  });

  it("refuses a PIN code the doctor does not serve", () => {
    expect(() => checkHomeVisit(doctor, { visitAddress: "Flat 4, Rose Villa", visitPincode: "560001" })).toThrow(/560001/);
  });

  it("needs an address and a valid PIN code", () => {
    expect(() => checkHomeVisit(doctor, { visitAddress: "", visitPincode: "411001" })).toThrow(/address/);
    expect(() => checkHomeVisit(doctor, { visitAddress: "Flat 4, Rose Villa", visitPincode: "41100" })).toThrow(/6-digit/);
    expect(() => checkHomeVisit(doctor, { visitAddress: "Flat 4, Rose Villa", visitPincode: "011001" })).toThrow(/6-digit/);
  });

  it("checks served PIN codes", () => {
    expect(servesPincode(doctor, "411001")).toBe(true);
    expect(servesPincode(doctor, "411002")).toBe(false);
    expect(servesPincode({ ...doctor, offersHomeVisits: false }, "411001")).toBe(false);
  });
});

describe("PIN code list", () => {
  it("dedupes, trims and sorts", () => {
    expect(cleanHomeVisitPincodes(["411004", " 411001", "411004", ""])).toEqual(["411001", "411004"]);
  });
  it("rejects a bad PIN code", () => {
    expect(() => cleanHomeVisitPincodes(["411001", "12345"])).toThrow(/12345/);
  });
});

describe("labels", () => {
  it("names each visit type", () => {
    expect(modalityLabel("HOME_VISIT")).toBe("Home visit");
    expect(modalityLabel("TELEMEDICINE")).toBe("Video consult");
    expect(modalityLabel(null)).toBe("In-clinic visit");
  });
});
