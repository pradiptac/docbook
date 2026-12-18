import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@docbook/database";
import type { EmailMessage } from "../notifications/provider";
import { checkFailedJobAlerts, type JobAlertStore } from "./job-alerts";

function setup(admins = ["ops@example.test"]) {
  const map = new Map<string, string>();
  const store: JobAlertStore = {
    get: async (k) => map.get(k) ?? null,
    set: async (k, v) => map.set(k, v),
  };
  const sent: EmailMessage[] = [];
  const email = {
    name: "test",
    send: vi.fn(async (m: EmailMessage) => {
      sent.push(m);
      return { provider: "test", messageId: "1" };
    }),
  };
  const db = {
    userRole: {
      findMany: vi.fn(async () => admins.map((e) => ({ user: { email: e } }))),
    },
    auditLog: { create: vi.fn(async () => ({})) },
  } as unknown as PrismaClient;
  const config = { minNewFailures: 5, cooldownMs: 60 * 60_000, appUrl: "https://app.test" };
  return { db, store, email, sent, config };
}

const at = (min: number) => new Date(Date.UTC(2026, 11, 19, 10, min));

describe("checkFailedJobAlerts", () => {
  it("stays quiet below the threshold", async () => {
    const t = setup();
    const r = await checkFailedJobAlerts(t.db, {
      counts: [{ name: "webhook-delivery", failed: 3 }],
      store: t.store,
      email: t.email,
      config: t.config,
      now: at(0),
    });
    expect(r.sent).toBe(false);
    expect(t.sent).toHaveLength(0);
  });

  it("alerts admins once failures pass the threshold, with a link", async () => {
    const t = setup(["a@example.test", "b@example.test"]);
    const r = await checkFailedJobAlerts(t.db, {
      counts: [
        { name: "webhook-delivery", failed: 6 },
        { name: "email-retry", failed: 0 },
      ],
      store: t.store,
      email: t.email,
      config: t.config,
      now: at(0),
    });
    expect(r).toMatchObject({ sent: true, total: 6, newFailures: 6 });
    expect(t.sent.map((m) => m.to)).toEqual(["a@example.test", "b@example.test"]);
    expect(t.sent[0]?.text).toContain("webhook-delivery: 6 failed");
    expect(t.sent[0]?.text).toContain("https://app.test/admin/jobs");
    expect(t.sent[0]?.text).not.toContain("email-retry");
  });

  it("respects the cooldown, then reports only new failures", async () => {
    const t = setup();
    const run = (failed: number, min: number) =>
      checkFailedJobAlerts(t.db, {
        counts: [{ name: "webhook-delivery", failed }],
        store: t.store,
        email: t.email,
        config: t.config,
        now: at(min),
      });
    expect((await run(10, 0)).sent).toBe(true);
    expect(await run(20, 30)).toMatchObject({ sent: false, reason: "cooldown" });
    expect(await run(12, 61)).toMatchObject({ sent: false, reason: "below threshold" });
    expect(await run(20, 62)).toMatchObject({ sent: true, newFailures: 10 });
  });

  it("resets the baseline when failed jobs are cleared", async () => {
    const t = setup();
    const run = (failed: number, min: number) =>
      checkFailedJobAlerts(t.db, {
        counts: [{ name: "q", failed }],
        store: t.store,
        email: t.email,
        config: { ...t.config, cooldownMs: 1 },
        now: at(min),
      });
    await run(10, 0);
    expect(await run(0, 1)).toMatchObject({ sent: false, reason: "count fell" });
    expect(await run(5, 2)).toMatchObject({ sent: true, newFailures: 5 });
  });

  it("uses the JOB_ALERT_EMAILS override", async () => {
    const t = setup(["admin@example.test"]);
    await checkFailedJobAlerts(t.db, {
      counts: [{ name: "q", failed: 9 }],
      store: t.store,
      email: t.email,
      config: { ...t.config, recipients: "oncall@example.test, bad-address" },
      now: at(0),
    });
    expect(t.sent.map((m) => m.to)).toEqual(["oncall@example.test"]);
  });
});
