import { describe, expect, it } from "vitest";
import { parseLabText, parseReportDate } from "./report-reader";

const pick = (t: string) =>
  Object.fromEntries(parseLabText(t).map((v) => [v.test, v.value]));

describe("parseLabText", () => {
  it("reads common values and skips look-alike lines", () => {
    const got = pick(
      [
        "Glycated Haemoglobin (HbA1c) 7.4 % 4.0 - 5.6",
        "Mean Corpuscular Hemoglobin 29 pg",
        "Haemoglobin 13.2 g/dL 13 - 17",
        "VLDL Cholesterol 33 mg/dL",
        "LDL/HDL Ratio 3.4",
        "LDL Cholesterol 138 mg/dL",
        "HDL Cholesterol 41 mg/dL",
        "Cholesterol, Total 212 mg/dL",
        "Creatinine Clearance 95 mL/min",
        "Serum Creatinine 0.9 mg/dL",
      ].join("\n"),
    );
    expect(got).toEqual({
      hba1c: 7.4,
      hb: 13.2,
      chol: 212,
      ldl: 138,
      hdl: 41,
      creatinine: 0.9,
    });
  });
  it("does not take 25 from 25-OH vitamin D as the value", () => {
    expect(pick("25-OH Vitamin D, Total 18.5 ng/mL")).toEqual({ vitd: 19 });
    expect(pick("Vitamin D3 42 ng/mL")).toEqual({ vitd: 42 });
  });
  it("converts mmol/L and µmol/L", () => {
    expect(pick("Fasting Blood Sugar 7.2 mmol/L")).toEqual({ fbs: 130 });
    expect(pick("Total Cholesterol 5.2 mmol/L")).toEqual({ chol: 201 });
    expect(pick("Creatinine 80 umol/L")).toEqual({ creatinine: 0.9 });
  });
  it("ignores values outside a plausible range", () => {
    expect(pick("TSH 950 mIU/L")).toEqual({});
  });
});

describe("parseReportDate", () => {
  it("reads dd/mm/yyyy and dd-Mon-yyyy from date lines only", () => {
    expect(
      parseReportDate(
        "Patient ID 12/03/2025\nCollected On: 12/12/2026",
        "2026-12-24",
      ),
    ).toBe("2026-12-12");
    expect(parseReportDate("Reported: 3 Nov 2026", "2026-12-24")).toBe(
      "2026-11-03",
    );
    expect(parseReportDate("Report date 01/01/2027", "2026-12-24")).toBeNull();
  });
});

describe("numbers that are not the result", () => {
  it("skips brackets, ordinals and reference ranges", () => {
    const v = pick(
      [
        "Vitamin D (25-OH) 32.5 ng/mL 30-100",
        "TSH 3rd Generation 2.45 uIU/mL 0.4-4.2",
        "Glucose Fasting (70-110 mg/dL) 95",
        "Haemoglobin 13.5 g/dL 12.0 - 16.0",
      ].join("\n"),
    );
    expect(v.tsh).toBe(2.45);
    expect(v.fbs).toBe(95);
    expect(v.hb).toBe(13.5);
    expect(Math.round(Number(v.vitd))).toBe(33);
  });
  it("ignores impossible dates", () => {
    expect(parseReportDate("Collected 31/02/2026\nReported 12/03/2026", "2026-12-24")).toBe("2026-03-12");
  });
});
