import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { recallCounts, recallList } from "./recall";

const now = new Date("2026-12-24T06:00:00Z");
const DAY = 86400_000;
const appt = (
  id: string,
  patient: string,
  startsAt: Date,
  extra: Record<string, unknown> = {},
) => ({
  id,
  startsAt,
  patientUserId: patient,
  familyMemberId: null,
  doctorProfileId: "d1",
  patient: { name: `Patient ${patient}`, phone: "+919800000000" },
  familyMember: null,
  doctor: { slug: "dr-sen", displayName: "Dr Sen", user: { name: "Sen" } },
  ...extra,
});

const a1 = appt("a1", "p1", new Date(now.getTime() - 20 * DAY));
const a2 = appt("a2", "p2", new Date(now.getTime() - 5 * DAY), {
  feelingAnsweredAt: new Date(now.getTime() - 2 * DAY),
});
const a3 = appt("a3", "p3", new Date(now.getTime() - 30 * DAY));
const a4 = appt("a4", "p4", new Date(now.getTime() - 40 * DAY));

function fakeDb() {
  return {
    followUp: {
      findMany: async () => [
        {
          appointmentId: "a1",
          dueDate: new Date("2026-12-20T00:00:00Z"),
          note: "Bring sugar report",
        },
        {
          appointmentId: "a4",
          dueDate: new Date("2026-12-10T00:00:00Z"),
          note: null,
        },
      ],
    },
    appointment: {
      findMany: async (args: { where: Record<string, unknown> }) => {
        if ("feelingResponse" in args.where) return [a2];
        if ("id" in args.where) return [a1, a4];
        // Later visits: p4 already booked again.
        return [
          {
            doctorProfileId: "d1",
            patientUserId: "p4",
            familyMemberId: null,
            startsAt: new Date(now.getTime() + DAY),
          },
        ];
      },
    },
    prescription: {
      findMany: async () => [
        {
          signedAt: a3.startsAt,
          items: [
            { medicineName: "Metformin 500", duration: "1 month" },
            { medicineName: "Dolo", duration: "3 days" },
          ],
          appointment: a3,
        },
        {
          signedAt: a1.startsAt,
          items: [{ medicineName: "Pan 40", duration: "5 days" }],
          appointment: a1,
        },
      ],
    },
    recallReminder: {
      findMany: async () => [
        { appointmentId: "a1", sentAt: new Date(now.getTime() - DAY) },
      ],
    },
  } as unknown as PrismaClient;
}

describe("recallList", () => {
  it("finds overdue follow-ups, worse answers and long courses ending, and drops patients who rebooked", async () => {
    const rows = await recallList(fakeDb(), { doctorProfileId: "d1" }, { now });
    expect(rows.map((r) => r.appointmentId)).toEqual(["a2", "a1", "a3"]);
    expect(rows[0]!.reasons[0]!.reason).toBe("feeling_worse");
    expect(rows[1]!.reasons[0]!.detail).toBe(
      "Follow-up was due 20/12/2026 · Bring sugar report",
    );
    expect(rows[1]!.remindedAt).toBe(
      new Date(now.getTime() - DAY).toISOString(),
    );
    expect(rows[2]!.reasons[0]).toMatchObject({
      reason: "medicines_ending",
      detail: "Metformin 500 runs out on 24/12/2026",
    });
    expect(recallCounts(rows)).toEqual({
      all: 3,
      feeling_worse: 1,
      follow_up: 1,
      medicines_ending: 1,
    });
  });

  it("filters by reason", async () => {
    const rows = await recallList(
      fakeDb(),
      { doctorProfileId: "d1" },
      { now, reason: "follow_up" },
    );
    expect(rows.map((r) => r.appointmentId)).toEqual(["a1"]);
  });
});
