import { describe, expect, it } from "vitest";
import { procedureOutcomes } from "./procedure-board";

const now = new Date("2026-12-25T06:30:00Z"); // 12:00 pm IST
const daysAgo = (n: number) => new Date(now.getTime() - n * 86400_000);
const plan = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  templateKey: "minor_surgery",
  title: "Cyst removal",
  status: "done",
  scheduledAt: daysAgo(10),
  steps: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }],
  checked: ["a", "b"],
  acknowledgedAt: daysAgo(12) as Date | null,
  recoveryDays: 7,
  ...over,
});

describe("procedure outcomes", () => {
  it("is empty without procedures", () => {
    const o = procedureOutcomes({ plans: [], checkins: [], kept: new Map(), now });
    expect(o).toMatchObject({ total: 0, readPct: null, warnPct: null, pain: null, followUp: { due: 0, pct: null } });
  });

  it("counts reading, readiness, check-ins, warnings, follow-up and pain", () => {
    const plans = [
      plan("p1"),
      plan("p2", { acknowledgedAt: null, checked: ["a", "b", "c", "d"] }),
      plan("p3", { status: "cancelled" }),
      plan("p4", { templateKey: "cataract", title: "Cataract surgery (right eye)", scheduledAt: daysAgo(2), steps: [], checked: [] }),
    ];
    const checkins = [
      { planId: "p1", day: 1, pain: 6, warn: false },
      { planId: "p1", day: 2, pain: 4, warn: true },
      { planId: "p1", day: 5, pain: 2, warn: false },
      { planId: "p4", day: 1, pain: 3, warn: false },
    ];
    const kept = new Map([["p1", true], ["p2", false]]);
    const o = procedureOutcomes({ plans, checkins, kept, now });
    expect(o.total).toBe(3);
    expect(o.cancelled).toBe(1);
    expect(o.readPct).toBe(67);
    expect(o.readyPct).toBe(75); // (2/4 + 4/4) / 2
    expect(o.checkedInPct).toBe(67); // p1 and p4 of p1, p2, p4
    // expected days: p1 7, p2 7, p4 2 = 16; answered p1 3 + p4 1 = 4
    expect(o.checkinDaysPct).toBe(25);
    expect(o.warnPct).toBe(50);
    expect(o.followUp).toEqual({ due: 2, kept: 1, pct: 50 });
    expect(o.pain).toEqual({ first: 6, last: 2, n: 1 });
    expect(o.byProcedure[0]).toMatchObject({ label: "Minor procedure (local anaesthesia)", count: 2, warnPct: 100, followUpPct: 50 });
    expect(o.byProcedure[1]).toMatchObject({ count: 1, warnPct: 0, followUpPct: null });
  });

  it("leaves future procedures out", () => {
    const o = procedureOutcomes({ plans: [plan("f", { status: "planned", scheduledAt: daysAgo(-3) })], checkins: [], kept: new Map(), now });
    expect(o.total).toBe(0);
  });
});
