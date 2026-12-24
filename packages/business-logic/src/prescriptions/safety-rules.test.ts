import { describe, expect, it } from "vitest";
import { checkRxSafety, type RxSafetyPatient } from "@docbook/validation";

const adult: RxSafetyPatient = { ageYears: 35, weightKg: 70, allergies: [] };
const kinds = (ws: { kind: string; level: string }[]) =>
  ws.map((w) => `${w.level}:${w.kind}`);

describe("checkRxSafety", () => {
  it("passes an ordinary adult prescription", () => {
    const ws = checkRxSafety(
      [
        {
          medicineName: "Dolo 650",
          genericName: "Paracetamol",
          dosage: "650 mg",
          form: "Tablet",
          frequency: "1-1-1",
        },
        {
          medicineName: "Pan 40",
          genericName: "Pantoprazole",
          dosage: "40 mg",
          form: "Tablet",
          frequency: "1-0-0",
        },
      ],
      adult,
    );
    expect(ws).toEqual([]);
  });

  it("adds paracetamol across lines for the daily maximum", () => {
    const ws = checkRxSafety(
      [
        {
          medicineName: "Dolo 650",
          genericName: "Paracetamol",
          dosage: "650 mg",
          form: "Tablet",
          frequency: "2-2-2",
        },
        {
          medicineName: "Combiflam",
          genericName: "Ibuprofen + Paracetamol",
          dosage: "400 mg + 325 mg",
          form: "Tablet",
          frequency: "1-1-1",
        },
      ],
      adult,
    );
    expect(kinds(ws)).toContain("stop:max-dose");
    expect(kinds(ws)).toContain("check:duplicate");
    expect(ws.find((w) => w.kind === "max-dose")?.detail).toContain("4,875 mg");
  });

  it("flags two NSAIDs and an ARB with an ACE inhibitor", () => {
    const ws = checkRxSafety(
      [
        {
          medicineName: "Brufen 400",
          genericName: "Ibuprofen",
          dosage: "400 mg",
          form: "Tablet",
          frequency: "1-0-1",
        },
        {
          medicineName: "Voveran 50",
          genericName: "Diclofenac",
          dosage: "50 mg",
          form: "Tablet",
          frequency: "1-0-1",
        },
        {
          medicineName: "Telma 40",
          genericName: "Telmisartan",
          dosage: "40 mg",
          form: "Tablet",
          frequency: "1-0-0",
        },
        {
          medicineName: "Cardace 5",
          genericName: "Ramipril",
          dosage: "5 mg",
          form: "Capsule",
          frequency: "1-0-0",
        },
      ],
      adult,
    );
    expect(kinds(ws)).toEqual(
      expect.arrayContaining(["check:class", "stop:pair"]),
    );
  });

  it("catches a penicillin allergy by group and by brand, and warns on cephalosporins", () => {
    const amox = {
      medicineName: "Augmentin 625",
      genericName: "Amoxicillin + Clavulanic acid",
      dosage: "625 mg",
      form: "Tablet",
      frequency: "1-0-1",
    };
    expect(
      kinds(checkRxSafety([amox], { ...adult, allergies: ["Penicillin"] })),
    ).toContain("stop:allergy");
    expect(
      kinds(
        checkRxSafety([amox], {
          ...adult,
          allergies: ["allergic to augmentin"],
        }),
      ),
    ).toContain("stop:allergy");
    const cef = {
      medicineName: "Taxim-O 200",
      genericName: "Cefixime",
      dosage: "200 mg",
      form: "Tablet",
      frequency: "1-0-1",
    };
    expect(
      kinds(checkRxSafety([cef], { ...adult, allergies: ["penicillin"] })),
    ).toEqual(["check:allergy"]);
    expect(
      checkRxSafety([cef], { ...adult, allergies: ["None", "NKDA"] }),
    ).toEqual([]);
  });

  it("checks a child's dose by weight and age", () => {
    const child: RxSafetyPatient = { ageYears: 5, weightKg: 18, allergies: [] };
    const tooMuch = checkRxSafety(
      [
        {
          medicineName: "Dolo 650",
          genericName: "Paracetamol",
          dosage: "650 mg",
          form: "Tablet",
          frequency: "1-1-1",
        },
      ],
      child,
    );
    expect(tooMuch[0]).toMatchObject({ level: "stop", kind: "child-dose" });
    const syrupOk = checkRxSafety(
      [
        {
          medicineName: "Calpol 250",
          genericName: "Paracetamol",
          dosage: "250 mg/5 ml",
          form: "Suspension",
          frequency: "1-1-1",
          instructions: "5 ml",
        },
      ],
      child,
    );
    expect(syrupOk).toEqual([]);
    const guide = checkRxSafety(
      [
        {
          medicineName: "Calpol 250",
          genericName: "Paracetamol",
          dosage: "250 mg/5 ml",
          form: "Suspension",
          frequency: "SOS",
        },
      ],
      child,
    );
    expect(guide[0]?.detail).toContain("5.4 ml");
    const noWeight = checkRxSafety(
      [
        {
          medicineName: "Calpol 250",
          genericName: "Paracetamol",
          dosage: "250 mg/5 ml",
          form: "Suspension",
          frequency: "SOS",
        },
      ],
      { ageYears: 5, weightKg: null, allergies: [] },
    );
    expect(kinds(noWeight)).toEqual(["info:need-weight"]);
    const doxy = checkRxSafety(
      [
        {
          medicineName: "Doxt",
          genericName: "Doxycycline",
          dosage: "100 mg",
          form: "Capsule",
          frequency: "1-0-1",
        },
      ],
      { ageYears: 6, weightKg: 20, allergies: [] },
    );
    expect(kinds(doxy)).toContain("stop:child");
    const cetirizine = checkRxSafety(
      [
        {
          medicineName: "Cetzine",
          genericName: "Cetirizine",
          dosage: "10 mg",
          form: "Tablet",
          frequency: "HS",
        },
      ],
      { ageYears: 4, weightKg: 16, allergies: [] },
    );
    expect(kinds(cetirizine)).toContain("stop:max-dose");
  });

  it("flags pregnancy and breastfeeding", () => {
    const statin = {
      medicineName: "Atorva 10",
      genericName: "Atorvastatin",
      dosage: "10 mg",
      form: "Tablet",
      frequency: "0-0-1",
    };
    expect(
      kinds(checkRxSafety([statin], { ...adult, pregnancy: "pregnant" })),
    ).toEqual(["stop:pregnancy"]);
    expect(
      kinds(checkRxSafety([statin], { ...adult, pregnancy: "breastfeeding" })),
    ).toEqual(["stop:breastfeeding"]);
    const gel = {
      medicineName: "Adaferin",
      genericName: "Adapalene",
      dosage: "0.1%",
      form: "Gel",
      frequency: "HS",
    };
    expect(
      kinds(checkRxSafety([gel], { ...adult, pregnancy: "pregnant" })),
    ).toEqual(["stop:pregnancy"]);
    const voveranGel = {
      medicineName: "Voveran gel",
      genericName: "Diclofenac",
      dosage: "1%",
      form: "Gel",
      frequency: "1-1-1",
    };
    expect(
      checkRxSafety([voveranGel], { ...adult, pregnancy: "pregnant" }),
    ).toEqual([]);
  });

  it("knows vitamin D 60,000 IU is weekly, not daily", () => {
    const d3 = {
      medicineName: "Uprise-D3 60K",
      genericName: "Vitamin D3 (cholecalciferol)",
      dosage: "60000 IU",
      form: "Capsule",
    };
    expect(
      kinds(checkRxSafety([{ ...d3, frequency: "1-0-0" }], adult)),
    ).toEqual(["stop:max-dose"]);
    expect(checkRxSafety([{ ...d3, frequency: "Once a week" }], adult)).toEqual(
      [],
    );
  });
});
