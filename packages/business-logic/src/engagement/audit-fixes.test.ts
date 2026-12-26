import type { PrismaClient } from "@docbook/database";
import { describe, expect, it } from "vitest";
import { updateDoctorJointCare } from "./joint-care";
import { updateMyMind } from "./mind";
import { updateDoctorSugarCare } from "./sugar-care";
import { honestA1c, honestReading, sugarEarnings } from "./sugar-rewards";

type Handler = (args: unknown) => unknown;

/** A stand-in database: every call is recorded; unhandled calls return empty results. */
function fakeDb(over: Record<string, Record<string, Handler>> = {}) {
  const calls: { model: string; method: string; args: unknown }[] = [];
  const db: unknown = new Proxy(
    {},
    {
      get: (_t, model) => {
        if (typeof model !== "string" || model === "then") return undefined;
        return new Proxy(
          {},
          {
            get: (_t2, method) => async (args: unknown) => {
              if (typeof method !== "string") return undefined;
              calls.push({ model, method, args });
              const f = over[model]?.[method];
              if (f) return f(args);
              if (method === "findMany" || method === "groupBy") return [];
              if (method === "count") return 0;
              if (method.endsWith("Many")) return { count: 1 };
              return null;
            },
          },
        );
      },
    },
  );
  return { db: db as PrismaClient, calls };
}

const H = 3_600_000;

describe("audit: honest readings earn, back-dated ones do not", () => {
  it("accepts readings logged at the time or up to 2 days later", () => {
    const t = new Date("2027-01-05T08:00:00Z");
    expect(honestReading(t, t)).toBe(true);
    expect(honestReading(t, new Date(t.getTime() + 47 * H))).toBe(true);
    expect(honestReading(t, new Date(t.getTime() - 4 * 60_000))).toBe(true);
  });

  it("rejects back-dated and future-dated readings", () => {
    const t = new Date("2027-01-05T08:00:00Z");
    expect(honestReading(t, new Date(t.getTime() + 49 * H))).toBe(false);
    expect(honestReading(t, new Date(t.getTime() - 6 * 60_000))).toBe(false);
  });

  it("only counts HbA1c tests recorded within 30 days of the test", () => {
    const rec = new Date("2027-03-01T10:00:00Z");
    expect(honestA1c(new Date("2027-02-15T00:00:00Z"), rec)).toBe(true);
    expect(honestA1c(new Date("2027-01-01T00:00:00Z"), rec)).toBe(false);
    expect(honestA1c(new Date("2027-03-02T00:00:00Z"), rec)).toBe(false);
  });

  it("a week of readings typed in later earns no sugar week", async () => {
    // 2027-01-04 is a Monday; readings on 5 days that week.
    const days = ["04", "05", "06", "07", "08"].map(
      (d) => new Date(`2027-01-${d}T03:00:00Z`),
    );
    const now = new Date("2027-01-12T06:00:00Z");
    const since = new Date("2027-01-01T00:00:00Z");
    const run = (createdAt: (t: Date) => Date) =>
      sugarEarnings(
        fakeDb({
          sugarPlan: { findUnique: () => ({ id: "p1" }) },
          vitalReading: {
            findMany: () =>
              days.map((t) => ({ takenAt: t, createdAt: createdAt(t) })),
          },
        }).db,
        "u1",
        since,
        now,
      );
    expect((await run((t) => t)).map((e) => e.reason)).toEqual(["sugarWeek"]);
    expect(await run(() => now)).toEqual([]);
  });

  it("an old HbA1c report added today earns nothing", async () => {
    const now = new Date("2027-06-01T06:00:00Z");
    const out = await sugarEarnings(
      fakeDb({
        sugarPlan: { findUnique: () => ({ id: "p1" }) },
        labValue: {
          findMany: () => [
            { takenOn: new Date("2026-01-10T00:00:00Z"), createdAt: now },
            { takenOn: new Date("2026-05-10T00:00:00Z"), createdAt: now },
            { takenOn: new Date("2027-05-20T00:00:00Z"), createdAt: now },
          ],
        },
      }).db,
      "u1",
      new Date("2027-05-01T00:00:00Z"),
      now,
    );
    expect(out.map((e) => e.refId)).toEqual(["sa:p1:2027-05-20"]);
  });
});

describe("audit: a doctor cannot restart a plan the patient stopped", () => {
  const doctor = {
    doctorProfile: {
      findUnique: () => ({ id: "d1", displayName: "Dr A", user: { name: "A" } }),
    },
    appointment: { findFirst: () => ({ id: "a1" }) },
  };

  it("Easy joints", async () => {
    const { db } = fakeDb({
      ...doctor,
      jointPlan: { findUnique: () => ({ status: "stopped" }) },
    });
    await expect(
      updateDoctorJointCare(db, "doc", {
        action: "start",
        patientUserId: "p1",
        areas: ["knee"],
      }),
    ).rejects.toThrow("The patient paused this. Ask them to restart it.");
  });

  it("Steady sugar", async () => {
    const { db } = fakeDb({
      ...doctor,
      sugarPlan: { findUnique: () => ({ status: "stopped" }) },
    });
    await expect(
      updateDoctorSugarCare(db, "doc", {
        action: "start",
        patientUserId: "p1",
        conditions: ["diabetes"],
      }),
    ).rejects.toThrow("The patient paused this. Ask them to restart it.");
  });

  it("sugar targets need the plan's doctor or a completed visit", async () => {
    let visit = false;
    const { db } = fakeDb({
      ...doctor,
      appointment: {
        findFirst: (args) =>
          (args as { where: { status?: unknown } }).where.status ===
          "COMPLETED"
            ? visit
              ? { id: "a2" }
              : null
            : { id: "a1" },
      },
      sugarPlan: {
        findUnique: () => ({
          status: "active",
          startedByDoctorId: "d2",
          targetsByDoctorId: null,
        }),
      },
    });
    const input = { action: "targets", patientUserId: "p1", targets: {} };
    await expect(updateDoctorSugarCare(db, "doc", input)).rejects.toThrow(
      "Only a doctor who has seen this patient can set their targets.",
    );
    visit = true;
    await expect(
      updateDoctorSugarCare(db, "doc", input).catch((e: Error) => e.message),
    ).resolves.not.toBe(
      "Only a doctor who has seen this patient can set their targets.",
    );
  });
});

describe("audit: family alerts are claimed once a day", () => {
  it("a hard Calm mind day claims mdal:<user>:<day> and stops when already claimed", async () => {
    const now = new Date("2027-01-05T06:00:00Z");
    for (const claimed of [1, 0]) {
      const { db, calls } = fakeDb({
        mindPlan: { upsert: () => ({ familyAlerts: true }) },
        patientMoment: { createMany: () => ({ count: claimed }) },
      });
      await updateMyMind(db, "u1", { action: "day", mood: 1 }, now).catch(
        () => null,
      );
      const at = calls.findIndex(
        (c) =>
          c.model === "patientMoment" &&
          c.method === "createMany" &&
          (c.args as { data: { key: string }[] }).data[0]!.key ===
            "mdal:u1:2027-01-05",
      );
      expect(at).toBeGreaterThan(-1);
      // Helpers are looked up (and told) only when the claim is new.
      expect(calls[at + 1]?.model === "caregiverLink").toBe(claimed === 1);
    }
  });
});
