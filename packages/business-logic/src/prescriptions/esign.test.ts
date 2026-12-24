import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  assertAllowedForModality,
  restrictedForOnline,
  type RxSnapshot,
} from "./esign";
import { pdfSafe, renderPrescriptionPdf } from "./pdf";

export const sampleSnapshot: RxSnapshot = {
  rxNumber: "RX-2026-000042",
  version: 2,
  verifyCode: "K7QH3MZP2X",
  signedAt: "2026-12-24T05:30:00.000Z",
  letterhead: {
    kind: "clinic",
    title: "Care Clinic",
    tagline: "Multispeciality clinic · Indiranagar",
    address: "100 100 Feet Road, Bengaluru, Karnataka 560038",
    phone: "+91 80 4000 1234",
    email: "hello@careclinic.example",
    footer: "Mon–Sat 9 am – 8 pm · Emergency 080 4000 9999",
    logoKey: null,
    color: "#0F766E",
  },
  doctor: {
    name: "Dr Asha Rao",
    qualifications: "MBBS, MD (General Medicine)",
    specialities: "General Physician",
    registration: "Reg. no. KMC 123456 · Karnataka Medical Council",
    signatureKey: null,
  },
  patient: { name: "Ravi Kumar", age: 34, bookedBy: null, phone: "••••••3210" },
  visit: {
    date: "2026-12-24T05:00:00.000Z",
    modality: "IN_PERSON",
    place: "Care Clinic",
  },
  complaints: "Fever for 3 days, body ache, sore throat",
  vitals: { bp: "124/82", pulse: "92", temp: "100.4 F", weight: "72 kg" },
  diagnosis: "Acute viral fever with pharyngitis",
  items: Array.from({ length: 4 }, (_, i) => ({
    medicineName: ["Dolo", "Azithral", "Pantocid", "Cetzine"][i]!,
    genericName: ["Paracetamol", "Azithromycin", "Pantoprazole", "Cetirizine"][
      i
    ]!,
    form: "Tablet",
    strength: ["650 mg", "500 mg", "40 mg", "10 mg"][i]!,
    route: "Oral",
    frequency: ["1-1-1", "1-0-0", "1-0-0", "0-0-1"][i]!,
    timing: ["After food", "After food", "Empty stomach", "At bedtime"][i]!,
    duration: ["5 days", "3 days", "5 days", "5 days"][i]!,
    quantity: ["15 tablets", "3 tablets", "5 tablets", "5 tablets"][i]!,
    instructions:
      i === 0
        ? "Only if temperature is above 100 F. Not more than 4 in a day."
        : null,
  })),
  advice: "Drink plenty of water\nRest for 2–3 days\nWarm salt-water gargles",
  testsAdvised: "CBC\nDengue NS1 if fever continues",
  followUpDate: "2026-12-29",
  notes: null,
};

describe("online consultation restrictions", () => {
  it("flags narcotic and Schedule X medicines by name or generic", () => {
    expect(
      restrictedForOnline([
        { medicineName: "Ultracet", genericName: "Tramadol + Paracetamol" },
      ]),
    ).toEqual(["Ultracet"]);
    expect(restrictedForOnline([{ medicineName: "Dolo 650" }])).toEqual([]);
  });

  it("blocks them only on online visits", () => {
    const items = [{ medicineName: "Alprazolam 0.25 mg" }];
    expect(() => assertAllowedForModality("TELEMEDICINE", items)).toThrow(
      /online consultation/,
    );
    expect(() => assertAllowedForModality("IN_PERSON", items)).not.toThrow();
  });
});

describe("prescription PDF", () => {
  it("replaces characters the PDF font can't show", () => {
    expect(pdfSafe("₹500 – रवि")).toBe("Rs.500 – ???");
  });

  it("renders a clinic letterhead PDF, and a long one over several pages", async () => {
    const pdf = await renderPrescriptionPdf(
      sampleSnapshot,
      {},
      { verifyUrl: "https://example.test/rx/K7QH3MZP2X" },
    );
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const long = await renderPrescriptionPdf({
      ...sampleSnapshot,
      letterhead: {
        ...sampleSnapshot.letterhead,
        kind: "doctor",
        title: "Dr Asha Rao",
      },
      items: Array.from({ length: 24 }, () => sampleSnapshot.items[0]!),
    });
    expect((await PDFDocument.load(long)).getPageCount()).toBeGreaterThan(1);
  });
});
