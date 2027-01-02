import { createHash } from "node:crypto";
import type { PrismaClient } from "@docbook/database";

/**
 * Errors seen by the website, the browser and background jobs, grouped and
 * counted for Admin > Errors. Nothing about a person is kept: messages are
 * cleaned, and no address bar query, request body or user is stored.
 */

export type ErrorSource = "web" | "browser" | "jobs";
export type ErrorStatus = "OPEN" | "FIXED" | "IGNORED";
export const ERROR_STATUSES: ErrorStatus[] = ["OPEN", "FIXED", "IGNORED"];

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
export const SLOT_MS = 15 * MINUTE;
const FLUSH_MS = 2_000;
/** Different errors written per flush; more than this at once says nothing new. */
const MAX_BUFFER = 50;
const KEEP_DAYS = 90;

/** Pure: takes out what could be about a person, keeps what helps to find the fault. */
export function cleanErrorMessage(raw: string): string {
  // Prisma prints the whole query with its values; the last line says what went wrong.
  let text = raw;
  if (/Invalid `|invocation/.test(raw))
    text =
      raw
        .trim()
        .split("\n")
        .filter((l) => l.trim())
        .pop() ?? "";
  return (
    text
      .replace(/\s+/g, " ")
      .replace(/https?:\/\/[^\s"')]+/g, (u) => u.split("?")[0]!)
      .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+/g, "[email]")
      // Names of code ('findMany', "userId") stay; any other quoted text goes.
      .replace(/"([^"]*)"|(?<!\w)'([^']*)'|`([^`]*)`/g, (m, a?: string, b?: string, c?: string) =>
        /^[A-Za-z_$][\w$.]{0,40}$/.test(a ?? b ?? c ?? "") ? m : "[text]",
      )
      .replace(/\b(?=\w*\d)[A-Za-z0-9_-]{16,}\b/g, "[id]")
      .replace(/\+?\d[\d\s-]{4,}\d/g, "[number]")
      .trim()
      .slice(0, 300)
  );
}

/** Pure: a page or route address without ids or query. */
export function cleanPlace(raw: string): string {
  return raw
    .split(/[?#]/)[0]!
    .split("/")
    .map((s) =>
      !s.startsWith("[") && (/^\d+$/.test(s) || /^(?=.*\d)[\w-]{16,}$/.test(s) || s.includes("@") || s.includes("%")) ? "[id]" : s,
    )
    .join("/")
    .slice(0, 160);
}

/** Pure: only the "at file:line" lines; the first line repeats the message. */
export function cleanStack(raw: string | null | undefined): string | null {
  const lines = (raw ?? "")
    .split("\n")
    .filter((l) => /^\s*at\s/.test(l) || /^[^\s@]*@.+:\d+:\d+$/.test(l.trim()))
    .slice(0, 12)
    .map((l) =>
      l
        .trim()
        .replace(/\?[^\s):]*/g, "")
        .replace(/\/[^\s()]*\/(\.next|node_modules)\//g, "$1/")
        .slice(0, 200),
    );
  return lines.length ? lines.join("\n") : null;
}

/** Pure: how Next.js steers a page (redirect, not found) and visitors who left are not faults. */
export function isNoise(name: string, message: string, digest?: string | null): boolean {
  if (digest && /^(NEXT_|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT|HANGING_PROMISE)/.test(digest)) return true;
  if (/^(AbortError|ResponseAborted)$/.test(name)) return true;
  return /^(aborted|The operation was aborted|The user aborted a request|ECONNRESET|read ECONNRESET|Failed to fetch|Load failed|NetworkError when|Script error\.?$|ResizeObserver loop)/i.test(
    message,
  );
}

type Entry = {
  source: ErrorSource;
  name: string;
  message: string;
  place: string;
  stack: string | null;
  digest: string | null;
  version: string | null;
  count: number;
};
const buffer = new Map<string, Entry>();
let timer: ReturnType<typeof setTimeout> | null = null;

/** Notes an error and returns at once; never throws. The same error within two seconds is one write. */
export function reportError(db: PrismaClient, input: { source: ErrorSource; place: string; error: unknown; digest?: string | null }): void {
  try {
    const e = input.error as { name?: unknown; message?: unknown; stack?: unknown; digest?: unknown; code?: unknown } | null | undefined;
    const isObject = typeof e === "object" && e !== null;
    const rawMessage = isObject ? String(e.message ?? "") : String(input.error);
    const name =
      (isObject ? [e.name ?? "Error", typeof e.code === "string" ? e.code : null].filter(Boolean).join(" ") : "Error")
        .replace(/[^\w .:-]/g, "")
        .slice(0, 80) || "Error";
    const digest = input.digest ?? (isObject && typeof e.digest === "string" ? e.digest : null);
    if (isNoise(isObject ? String(e.name ?? "") : "", rawMessage, digest)) return;
    const message = cleanErrorMessage(rawMessage) || "No message";
    const place = cleanPlace(input.place);
    const fingerprint = createHash("sha256")
      .update([input.source, name, place, message.replace(/\d+/g, "#")].join("|"))
      .digest("hex")
      .slice(0, 40);
    const seen = buffer.get(fingerprint);
    if (seen) seen.count += 1;
    else if (buffer.size < MAX_BUFFER) {
      const version = process.env.NEXT_PUBLIC_APP_COMMIT?.trim() || process.env.APP_COMMIT?.trim() || null;
      const stack = isObject && typeof e.stack === "string" ? cleanStack(e.stack) : null;
      buffer.set(fingerprint, {
        source: input.source,
        name,
        message,
        place,
        stack,
        digest: digest?.slice(0, 40) ?? null,
        version,
        count: 1,
      });
    }
    if (!timer) {
      timer = setTimeout(() => void flushErrors(db), FLUSH_MS);
      timer.unref?.();
    }
  } catch {
    /* reporting a fault must not cause another */
  }
}

/** Writes what was noted. Called by itself two seconds after the first error. */
export async function flushErrors(db: PrismaClient, now = new Date()): Promise<number> {
  if (timer) clearTimeout(timer);
  timer = null;
  const entries = [...buffer];
  buffer.clear();
  const slot = new Date(Math.floor(now.getTime() / SLOT_MS) * SLOT_MS);
  let written = 0;
  for (const [fingerprint, { count, ...e }] of entries) {
    try {
      const row = await db.appError.upsert({
        where: { fingerprint },
        create: { fingerprint, ...e, count, firstAt: now, lastAt: now },
        update: { count: { increment: count }, lastAt: now, version: e.version, digest: e.digest, stack: e.stack },
        select: { id: true, status: true },
      });
      await db.appErrorSlot.upsert({
        where: { errorId_slot: { errorId: row.id, slot } },
        create: { errorId: row.id, slot, count },
        update: { count: { increment: count } },
      });
      if (row.status === "FIXED") await db.appError.update({ where: { id: row.id }, data: { status: "OPEN" } });
      written += 1;
    } catch (error) {
      console.error("[docbook] an error could not be recorded", error instanceof Error ? error.name : "");
    }
  }
  return written;
}

export async function listAppErrors(db: PrismaClient, now = new Date()) {
  const [rows, recent] = await Promise.all([
    db.appError.findMany({ orderBy: { lastAt: "desc" }, take: 500 }),
    db.appErrorSlot.groupBy({ by: ["errorId"], where: { slot: { gt: new Date(now.getTime() - DAY) } }, _sum: { count: true } }),
  ]);
  const today = new Map(recent.map((r) => [r.errorId, r._sum.count ?? 0]));
  return rows.map((r) => ({
    id: r.id,
    source: r.source as ErrorSource,
    name: r.name,
    message: r.message,
    place: r.place,
    stack: r.stack,
    digest: r.digest,
    version: r.version,
    status: r.status as ErrorStatus,
    count: r.count,
    last24h: today.get(r.id) ?? 0,
    firstAt: r.firstAt.toISOString(),
    lastAt: r.lastAt.toISOString(),
  }));
}
export type AppErrorRow = Awaited<ReturnType<typeof listAppErrors>>[number];

/** False when there is no such error. */
export async function setErrorStatus(db: PrismaClient, actorUserId: string, id: string, status: ErrorStatus): Promise<boolean> {
  const done = await db.appError.updateMany({ where: { id }, data: { status } });
  if (!done.count) return false;
  await db.auditLog.create({
    data: { actorId: actorUserId, action: "system.error_status", entityType: "app_error", entityId: id, metadata: { status } },
  });
  return true;
}

/** Sweep step: errors not seen for 90 days go, and so do old counts and closed alerts. */
export async function clearOldErrors(db: PrismaClient, now = new Date()) {
  const before = new Date(now.getTime() - KEEP_DAYS * DAY);
  const [errors] = await Promise.all([
    db.appError.deleteMany({ where: { lastAt: { lt: before } } }),
    db.appErrorSlot.deleteMany({ where: { slot: { lt: before } } }),
    db.siteAlert.deleteMany({ where: { closedAt: { lt: new Date(now.getTime() - 2 * KEEP_DAYS * DAY) } } }),
  ]);
  return { oldErrorsCleared: errors.count };
}
