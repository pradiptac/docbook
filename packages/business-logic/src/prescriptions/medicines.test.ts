import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { patientRxInstruction } from "@docbook/validation";
import { searchMedicines } from "./medicines";

const catalog = [
  {
    name: "Paracetamol",
    strength: "650 mg",
    form: "Tablet",
    brands: ["Dolo 650", "Calpol 650"],
    category: "Fever and pain",
    frequency: "1-1-1",
    duration: "3 days",
    timing: "After food",
  },
  {
    name: "Pantoprazole",
    strength: "40 mg",
    form: "Tablet",
    brands: ["Pan 40", "Pantocid 40"],
    category: "Stomach and gut",
    frequency: "1-0-0",
    duration: "7 days",
    timing: "Empty stomach",
  },
];

function fakeDb(usual: { medicineName: string; dosage: string }[] = []) {
  return {
    doctorProfile: { findUnique: async () => ({ id: "doc1" }) },
    prescriptionItem: {
      findMany: async () =>
        usual.map((u) => ({
          ...u,
          frequency: "1-0-1",
          duration: "5 days",
          instructions: null,
          genericName: null,
          form: "Tablet",
          route: null,
          timing: null,
          quantity: null,
        })),
    },
    medicineCatalog: {
      findMany: async ({
        where,
      }: {
        where: { searchText: { contains: string } };
      }) =>
        catalog.filter((c) =>
          [c.name, ...c.brands]
            .join(" ")
            .toLowerCase()
            .includes(where.searchText.contains),
        ),
    },
  } as unknown as PrismaClient;
}

describe("searchMedicines", () => {
  it("waits for three letters", async () => {
    expect(await searchMedicines(fakeDb(), "u1", "do")).toEqual([]);
  });

  it("finds a brand and fills the generic, dose and days", async () => {
    const [first] = await searchMedicines(fakeDb(), "u1", "dolo");
    expect(first).toMatchObject({
      medicineName: "Dolo 650",
      genericName: "Paracetamol",
      dosage: "",
      frequency: "1-1-1",
      timing: "After food",
      source: "list",
    });
  });

  it("puts the doctor's usual medicines first", async () => {
    const res = await searchMedicines(
      fakeDb([{ medicineName: "Pantop 40", dosage: "40 mg" }]),
      "u1",
      "pant",
    );
    expect(res[0]).toMatchObject({
      medicineName: "Pantop 40",
      source: "usual",
    });
    expect(res.map((r) => r.medicineName)).toContain("Pantoprazole");
  });
});

describe("patientRxInstruction", () => {
  it("writes dose times, food timing and days in Hindi", () => {
    expect(
      patientRxInstruction(
        { frequency: "1-0-1", timing: "After food", duration: "5 days" },
        "hi",
      ),
    ).toBe("सुबह 1, रात 1 · खाने के बाद · 5 दिन");
  });

  it("handles OD, months and Tamil plurals", () => {
    expect(
      patientRxInstruction(
        { frequency: "OD", timing: "Empty stomach", duration: "1 month" },
        "ta",
      ),
    ).toBe("நாளுக்கு ஒரு முறை · வெறும் வயிற்றில் · 1 மாதம்");
  });

  it("is empty for English and leaves unknown text out", () => {
    expect(patientRxInstruction({ frequency: "1-0-1" }, "en")).toBeNull();
    expect(
      patientRxInstruction(
        { frequency: "as advised", duration: "till review" },
        "hi",
      ),
    ).toBeNull();
  });

  it("does not repeat bedtime", () => {
    expect(
      patientRxInstruction(
        { frequency: "HS", timing: "At bedtime", duration: "14 days" },
        "bn",
      ),
    ).toBe("ঘুমানোর আগে · 14 দিন");
  });
});

describe("searchMedicines word matching", () => {
  it("matches the start of a word, not the middle", async () => {
    const res = await searchMedicines(fakeDb(), "u1", "ocid");
    expect(res).toEqual([]);
    const pan = await searchMedicines(fakeDb(), "u1", "40 ");
    expect(pan).toEqual([]);
  });
});
