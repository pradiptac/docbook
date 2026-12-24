import { describe, expect, it } from "vitest";
import { prescriptionFhirBundle } from "./fhir";
import type { RxSnapshot } from "./esign";

const snap = {
  rxNumber: "RX-2026-000003",
  version: 2,
  verifyCode: "K7QH3MZP2X",
  signedAt: "2026-12-24T06:00:00.000Z",
  letterhead: {
    kind: "doctor",
    title: "Dr A",
    tagline: null,
    address: null,
    phone: null,
    email: null,
    footer: null,
    logoKey: null,
    color: null,
  },
  doctor: {
    name: "Dr A Sen",
    qualifications: "MBBS",
    specialities: null,
    registration: "WBMC 12345",
    signatureKey: null,
  },
  patient: { name: "Arjun P", age: 38, bookedBy: null, phone: null },
  visit: {
    date: "2026-12-24T05:00:00.000Z",
    modality: "IN_PERSON",
    place: null,
  },
  complaints: null,
  vitals: {},
  diagnosis: "Acute pharyngitis",
  items: [
    {
      medicineName: "Dolo 650",
      genericName: "Paracetamol",
      form: "Tablet",
      strength: "650 mg",
      route: "Oral",
      frequency: "1-1-1",
      timing: "After food",
      duration: "3 days",
      quantity: "9 tablets",
      instructions: null,
    },
  ],
  advice: null,
  testsAdvised: null,
  followUpDate: null,
  notes: null,
} as unknown as RxSnapshot;

describe("prescriptionFhirBundle", () => {
  it("builds an ABDM PrescriptionRecord document bundle", () => {
    const b = prescriptionFhirBundle(snap, {
      prescriptionId: "rx1",
      patientId: "u1",
      abhaAddress: "arjun@sbx",
      pdfBase64: "JVBERi0=",
      baseUrl: "https://x.test",
    });
    expect(b.type).toBe("document");
    const types = b.entry.map((e) => e.resource.resourceType);
    expect(types).toEqual([
      "Composition",
      "Patient",
      "Practitioner",
      "MedicationRequest",
      "Condition",
      "Binary",
    ]);
    const comp = b.entry[0]!.resource as {
      type: { coding: { code: string }[] };
      section: { entry: { reference: string }[] }[];
    };
    expect(comp.type.coding[0]!.code).toBe("440545006");
    // Every reference in the composition points at an entry in the bundle.
    const urls = new Set(b.entry.map((e) => e.fullUrl));
    for (const r of comp.section[0]!.entry)
      expect(urls.has(r.reference)).toBe(true);
    expect(
      [...urls].every((u) =>
        /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
          u,
        ),
      ),
    ).toBe(true);
    const med = b.entry[3]!.resource as {
      medicationCodeableConcept: { text: string };
      dispenseRequest: { quantity: { value: number; unit: string } };
    };
    expect(med.medicationCodeableConcept.text).toBe("Dolo 650 (Paracetamol)");
    expect(med.dispenseRequest.quantity).toEqual({ value: 9, unit: "tablets" });
    // Same prescription, same ids.
    expect(
      prescriptionFhirBundle(snap, {
        prescriptionId: "rx1",
        patientId: "u1",
        baseUrl: "https://x.test",
      }).entry[0]!.fullUrl,
    ).toBe(b.entry[0]!.fullUrl);
  });
});
