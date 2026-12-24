import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { syncPrescriptionReminders, timesFromFrequency } from "./medicines";

type Rem = {
  id: string;
  userId: string;
  prescriptionItemId: string | null;
  medicineName: string;
  times: string[];
  active: boolean;
  startDate: Date;
  endDate: Date | null;
  dosage?: string | null;
};

function fakeDb(
  items: {
    id: string;
    medicineName: string;
    frequency: string;
    duration: string;
  }[],
  reminders: Rem[],
) {
  return {
    prescription: {
      findUnique: async () => ({
        id: "rx1",
        patientUserId: "u1",
        appointment: { familyMemberId: null },
        items: items.map((i) => ({ ...i, dosage: "", instructions: null })),
      }),
    },
    medicineReminder: {
      findMany: async ({
        where,
      }: {
        where: { prescriptionItemId: { in: string[] } };
      }) =>
        reminders.filter(
          (r) =>
            r.prescriptionItemId &&
            where.prescriptionItemId.in.includes(r.prescriptionItemId),
        ),
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Rem>;
      }) => {
        const r = reminders.find((x) => x.id === where.id)!;
        Object.assign(r, data);
        return r;
      },
      create: async ({ data }: { data: Partial<Rem> }) => {
        const r = {
          id: `r${reminders.length + 1}`,
          active: true,
          ...data,
        } as Rem;
        reminders.push(r);
        return r;
      },
    },
  } as unknown as PrismaClient;
}

const now = new Date("2026-12-24T05:00:00Z");

describe("syncPrescriptionReminders", () => {
  it("turns reminders on for a new prescription, skipping SOS and weekly lines", async () => {
    const rems: Rem[] = [];
    const out = await syncPrescriptionReminders(
      fakeDb(
        [
          {
            id: "i1",
            medicineName: "Dolo 650",
            frequency: "1-0-1",
            duration: "3 days",
          },
          {
            id: "i2",
            medicineName: "Cetzine",
            frequency: "SOS",
            duration: "5 days",
          },
          {
            id: "i3",
            medicineName: "Uprise-D3 60K",
            frequency: "Once a week",
            duration: "8 weeks",
          },
        ],
        rems,
      ),
      "rx1",
      [],
      now,
    );
    expect(out).toEqual({ created: 1, updated: 0, stopped: 0 });
    expect(rems[0]).toMatchObject({
      prescriptionItemId: "i1",
      times: ["08:00", "21:00"],
    });
    expect(rems[0]!.endDate?.toISOString().slice(0, 10)).toBe("2026-12-26");
  });

  it("carries reminders across a new version and stops dropped medicines", async () => {
    const start = new Date("2026-12-20T00:00:00Z");
    const rems: Rem[] = [
      {
        id: "a",
        userId: "u1",
        prescriptionItemId: "old1",
        medicineName: "Dolo 650",
        times: ["08:00"],
        active: true,
        startDate: start,
        endDate: null,
      },
      {
        id: "b",
        userId: "u1",
        prescriptionItemId: "old2",
        medicineName: "Pan 40",
        times: ["08:00"],
        active: true,
        startDate: start,
        endDate: null,
      },
    ];
    const out = await syncPrescriptionReminders(
      fakeDb(
        [
          {
            id: "new1",
            medicineName: "Dolo 650",
            frequency: "1-1-1",
            duration: "5 days",
          },
          {
            id: "new2",
            medicineName: "Azithral 500",
            frequency: "1-0-0",
            duration: "3 days",
          },
        ],
        rems,
      ),
      "rx1",
      [
        { id: "old1", medicineName: "Dolo 650" },
        { id: "old2", medicineName: "Pan 40" },
      ],
      now,
    );
    expect(out).toEqual({ created: 1, updated: 1, stopped: 1 });
    expect(rems.find((r) => r.id === "a")).toMatchObject({
      prescriptionItemId: "new1",
      times: ["08:00", "14:00", "21:00"],
      active: true,
    });
    expect(
      rems
        .find((r) => r.id === "a")!
        .endDate?.toISOString()
        .slice(0, 10),
    ).toBe("2026-12-24");
    expect(rems.find((r) => r.id === "b")!.active).toBe(false);
  });

  it("does not ring daily for weekly doses", () => {
    expect(timesFromFrequency("Once a week")).toEqual([]);
    expect(timesFromFrequency("BD")).toEqual(["09:00", "21:00"]);
  });
});
