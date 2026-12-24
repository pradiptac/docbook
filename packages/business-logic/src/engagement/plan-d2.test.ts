import { describe, expect, it } from "vitest";
import {
  plainMedicineLine,
  plainVisitSummary,
  plainWords,
} from "./visit-plain";
import { platformFeeFor, refundRuleText } from "./price-info";

describe("plain-language visit summary", () => {
  it("turns common note short forms into everyday words", () => {
    expect(plainWords("k/c/o HTN, T2DM. c/o fever x 3 days")).toBe(
      "known to have high blood pressure, type 2 diabetes. complains of fever for 3 days",
    );
    expect(plainWords("Imp: URTI")).toBe("likely: cold or throat infection");
    expect(plainWords("Advised CBC, LFT and USG")).toBe(
      "Advised complete blood count, liver test and ultrasound",
    );
  });

  it("writes a medicine line people can follow", () => {
    expect(
      plainMedicineLine({
        medicineName: "Paracetamol",
        dosage: "650 mg",
        frequency: "BD",
        timing: "PC",
        duration: "5 days",
      }),
    ).toBe("Paracetamol 650 mg: twice a day, after food, for 5 days");
    expect(
      plainMedicineLine({
        medicineName: "Dolo 650",
        dosage: "650",
        frequency: "SOS",
      }),
    ).toBe("Dolo 650: only when needed");
    expect(
      plainMedicineLine({
        medicineName: "Pan 40",
        frequency: "1-0-0",
        timing: "AC",
      }),
    ).toBe("Pan 40: once a day, before food");
  });

  it("builds why, found, what to do and when to get help", () => {
    const s = plainVisitSummary({
      note: {
        chiefComplaint: "c/o cough",
        assessment: "LRTI",
        plan: "Steam inhalation\nCXR if no better in 3 days",
      },
      items: [
        {
          medicineName: "Azithromycin 500",
          frequency: "OD",
          duration: "3 days",
        },
      ],
      prescriptionNotes: null,
      followUp: { dueDate: "2027-01-05", note: null },
    });
    expect(s.why).toBe("complains of cough");
    expect(s.found).toBe("chest infection");
    expect(s.todo).toEqual([
      "Take 1 medicine:",
      "• Azithromycin 500: once a day, for 3 days",
      "Steam inhalation",
      "chest X-ray if no better in 3 days",
      "See the doctor again by 05/01/2027.",
    ]);
    expect(s.watchFor).toMatch(/112/);
    expect(s.empty).toBe(false);
  });

  it("is empty when the doctor wrote nothing", () => {
    const s = plainVisitSummary({ note: null, items: [], followUp: null });
    expect(s.empty).toBe(true);
    expect(s.watchFor).toBeNull();
  });
});

describe("price before booking", () => {
  it("adds the platform fee only when set", () => {
    expect(platformFeeFor(50000, 0)).toBe(0);
    expect(platformFeeFor(50000, 500)).toBe(2500);
    expect(platformFeeFor(0, 500)).toBe(0);
  });

  it("states the refund rule in one sentence", () => {
    expect(
      refundRuleText({
        patientCanCancel: true,
        fullRefundHours: 24,
        lateRefundPercent: 50,
      }),
    ).toBe(
      "Full refund if you cancel 24 h or more before. After that, 50% back.",
    );
    expect(
      refundRuleText({
        patientCanCancel: true,
        fullRefundHours: 12,
        lateRefundPercent: 0,
      }),
    ).toBe(
      "Full refund if you cancel 12 h or more before. After that, no refund.",
    );
    expect(
      refundRuleText({
        patientCanCancel: false,
        fullRefundHours: 24,
        lateRefundPercent: 50,
      }),
    ).toMatch(/off/);
  });
});
