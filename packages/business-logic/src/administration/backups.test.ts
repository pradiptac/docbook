import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { notifyUser } from "../engagement/inbox";
import { backupState, sendBackupAlerts } from "./backups";

vi.mock("../engagement/inbox", () => ({ notifyUser: vi.fn(async () => null) }));

const now = new Date("2027-01-02T10:00:00Z");
const ago = (h: number) => new Date(now.getTime() - h * 3_600_000);
type Row = { id: string; kind: string; ok: boolean; file: null; bytes: bigint | null; message: null; createdAt: Date };
const run = (kind: string, ok: boolean, hours: number): Row => ({
  id: `${kind}${hours}`,
  kind,
  ok,
  file: null,
  bytes: 10n,
  message: null,
  createdAt: ago(hours),
});

/** Rows are newest first, as the queries ask for them. */
function db(rows: Row[], toldBefore = false) {
  return {
    backupRun: {
      findMany: async () => rows,
      findFirst: async ({ where }: { where: { kind: string | { in: string[] }; ok?: boolean } }) => {
        const kind = where.kind;
        return (
          rows.find(
            (r) => (typeof kind === "string" ? r.kind === kind : kind.in.includes(r.kind)) && (where.ok == null || r.ok === where.ok),
          ) ?? null
        );
      },
    },
    inAppNotification: { findFirst: async () => (toldBefore ? { id: "x" } : null) },
    userRole: { findMany: async () => [{ userId: "a", user: { email: "a@example.com" } }] },
  } as unknown as PrismaClient;
}
const email = { name: "test", send: vi.fn(async () => ({ id: "1" })) };
const alerts = (rows: Row[], told = false) => sendBackupAlerts(db(rows, told), now, email as never);

beforeEach(() => vi.clearAllMocks());

describe("backup alerts", () => {
  it("says nothing where backups never ran", async () => {
    expect(backupState(null, false, now)).toBe("none");
    expect(await alerts([])).toEqual({ backupAlerts: 0 });
  });
  it("is quiet after a good backup of any kind", async () => {
    expect(await alerts([run("files", false, 1), run("deploy", true, 29)])).toEqual({ backupAlerts: 0 });
  });
  it("speaks up when the last good copy is old, even if newer runs failed", async () => {
    expect(await alerts([run("daily", false, 1), run("daily", true, 31)])).toEqual({ backupAlerts: 1 });
    expect(notifyUser).toHaveBeenCalledOnce();
    expect(email.send).toHaveBeenCalledOnce();
  });
  it("speaks up when the newest test restore failed, and only once a day", async () => {
    const rows = [run("daily", true, 2), run("verify", false, 2), run("verify", true, 170)];
    expect(await alerts(rows)).toEqual({ backupAlerts: 1 });
    expect(await alerts(rows, true)).toEqual({ backupAlerts: 0 });
  });
});
