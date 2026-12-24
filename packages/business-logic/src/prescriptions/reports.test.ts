import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { prescriptionReport, rxReportPeriod } from "./reports";

const doc = (name: string) => ({ displayName: name, user: { name } });
const rows = [
  {
    id: "a",
    createdAt: new Date("2026-12-24T04:00:00Z"),
    currentVersion: 2,
    startedFrom: "template",
    templateId: "t1",
    doctorProfileId: "d1",
    doctor: doc("Dr Sen"),
    items: [
      { medicineName: "Dolo 650", genericName: "Paracetamol" },
      { medicineName: "Pan 40", genericName: null },
    ],
  },
  {
    id: "b",
    createdAt: new Date("2026-12-23T20:00:00Z"),
    currentVersion: 1,
    startedFrom: "repeat",
    templateId: null,
    doctorProfileId: "d1",
    doctor: doc("Dr Sen"),
    items: [{ medicineName: "dolo 650", genericName: null }],
  },
  {
    id: "c",
    createdAt: new Date("2026-12-22T06:00:00Z"),
    currentVersion: 1,
    startedFrom: null,
    templateId: null,
    doctorProfileId: "d2",
    doctor: doc("Dr Roy"),
    items: [{ medicineName: "Azithral 500", genericName: "Azithromycin" }],
  },
];

function fakeDb(capture: { where?: unknown }) {
  return {
    prescription: {
      findMany: async (args: { where: unknown }) => (
        (capture.where = args.where),
        rows
      ),
    },
    rxTemplate: { findMany: async () => [{ id: "t1", name: "Viral fever" }] },
    auditLog: {
      findMany: async () => [
        { metadata: { safetyOverrides: ["allergy: x"] } },
        { metadata: { itemCount: 1 } },
      ],
    },
  } as unknown as PrismaClient;
}

describe("prescriptionReport", () => {
  it("counts per IST day, medicines, starting points and overrides", async () => {
    const cap: { where?: unknown } = {};
    const r = await prescriptionReport(
      fakeDb(cap),
      { clinicId: "c1" },
      7,
      new Date("2026-12-24T10:00:00Z"),
    );
    expect(r.total).toBe(3);
    expect(r.perDay).toHaveLength(7);
    expect(r.perDay.at(-1)).toEqual({ date: "2026-12-24", value: 2 }); // 20:00 UTC on 23/12 is 24/12 in IST
    expect(r.perDay.find((d) => d.date === "2026-12-22")?.value).toBe(1);
    expect(r.topMedicines[0]).toMatchObject({
      name: "Dolo 650",
      generic: "Paracetamol",
      count: 2,
      prescriptions: 2,
    });
    expect(r.startedFrom).toEqual({
      template: 1,
      repeat: 1,
      blank: 0,
      unknown: 1,
    });
    expect(r.topTemplates).toEqual([{ name: "Viral fever", count: 1 }]);
    expect(r.safetyOverrides).toBe(1);
    expect(r.revised).toBe(1);
    expect(r.avgMedicines).toBe(1.3);
    expect(r.byDoctor[0]).toMatchObject({
      name: "Dr Sen",
      total: 2,
      templateShare: 50,
    });
    expect(JSON.stringify(cap.where)).toContain('"clinicId":"c1"');
  });

  it("only accepts the offered periods", () => {
    expect(rxReportPeriod("90")).toBe(90);
    expect(rxReportPeriod("365")).toBe(30);
  });
});
