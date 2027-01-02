import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@docbook/database";
import { cleanErrorMessage, cleanPlace, cleanStack, flushErrors, isNoise, reportError } from "./errors";
import { siteProblems } from "./site-alerts";

describe("what an error keeps", () => {
  it("drops anything about a person", () => {
    expect(cleanErrorMessage("Mail to asha.r@example.com failed")).toBe("Mail to [email] failed");
    expect(cleanErrorMessage("SMS to +91 98765 43210 failed")).toBe("SMS to [number] failed");
    expect(cleanErrorMessage('Patient "Asha Rao" not found')).toBe("Patient [text] not found");
    expect(cleanErrorMessage("No visit cmc4x9k2l0001abcd1234")).toBe("No visit [id]");
    expect(cleanErrorMessage("GET https://x.test/a?token=abc failed")).toBe("GET https://x.test/a failed");
  });
  it("keeps what helps to find the fault", () => {
    expect(cleanErrorMessage("Cannot read properties of undefined (reading 'findMany')")).toBe(
      "Cannot read properties of undefined (reading 'findMany')",
    );
    expect(cleanErrorMessage("Can't find it, they're gone")).toBe("Can't find it, they're gone");
  });
  it("keeps only the last line of a Prisma error, never the query", () => {
    const raw = 'Invalid `prisma.user.findFirst()` invocation:\n\n{\n  where: { name: "Asha Rao" }\n}\n\nUnknown argument `nme`.';
    expect(cleanErrorMessage(raw)).toBe("Unknown argument `nme`.");
  });
  it("takes ids and the query out of an address", () => {
    expect(cleanPlace("/patient/visits/cmc4x9k2l0001abcd1234?tab=a")).toBe("/patient/visits/[id]");
    expect(cleanPlace("GET /api/v1/appointments/[id]")).toBe("GET /api/v1/appointments/[id]");
  });
  it("keeps code lines of the stack without the message", () => {
    expect(cleanStack("Error: Asha\n    at go (/srv/apps/web/.next/server/a.js:1:2)\nhello")).toBe("at go (.next/server/a.js:1:2)");
  });
  it("ignores redirects and visitors who left", () => {
    expect(isNoise("Error", "NEXT_REDIRECT", "NEXT_REDIRECT;replace;/login")).toBe(true);
    expect(isNoise("AbortError", "x")).toBe(true);
    expect(isNoise("TypeError", "x is not a function")).toBe(false);
  });
});

describe("recording", () => {
  afterEach(() => vi.restoreAllMocks());
  it("writes the same error once with its count, and opens a fixed one again", async () => {
    const upsert = vi.fn(async () => ({ id: "e1", status: "FIXED" }));
    const update = vi.fn(async () => ({}));
    const db = { appError: { upsert, update }, appErrorSlot: { upsert: vi.fn(async () => ({})) } } as unknown as PrismaClient;
    for (let i = 0; i < 3; i++) reportError(db, { source: "web", place: "GET /a", error: new Error(`Row ${i} is broken`) });
    expect(await flushErrors(db)).toBe(1);
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ count: 3, place: "GET /a" }) }));
    expect(update).toHaveBeenCalledWith({ where: { id: "e1" }, data: { status: "OPEN" } });
  });
  it("survives a database that is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    reportError({} as PrismaClient, { source: "jobs", place: "x", error: "boom" });
    expect(await flushErrors({} as PrismaClient)).toBe(0);
  });
});

describe("site problems", () => {
  const now = new Date("2027-01-02T10:00:00Z");
  const ago = (min: number) => new Date(now.getTime() - min * 60_000);
  const calm = { errorsHour: 0, errorsWeek: 0, failedHour: 0, paidHour: 0, webhooksHour: 0, beats: {} };
  const kinds = (n: Partial<typeof calm> & { beats?: Record<string, Date> }) =>
    siteProblems({ ...calm, ...n }, { errors: 10, payments: 5 }, now).map((p) => p.kind);

  it("is quiet when all is well, and where workers never ran", () => {
    expect(kinds({})).toEqual([]);
    expect(kinds({ beats: { web: ago(1), jobs: ago(2), sweep: ago(30) } })).toEqual([]);
  });
  it("needs more errors than the limit and than usual", () => {
    expect(kinds({ errorsHour: 9, errorsWeek: 9 })).toEqual([]);
    expect(kinds({ errorsHour: 10, errorsWeek: 10 })).toEqual(["errors"]);
    // 20 an hour all week: 30 is a busy hour, 70 is trouble.
    expect(kinds({ errorsHour: 30, errorsWeek: 30 + 20 * 168 })).toEqual([]);
    expect(kinds({ errorsHour: 70, errorsWeek: 70 + 20 * 168 })).toEqual(["errors"]);
  });
  it("tells declined cards from a broken payment provider", () => {
    expect(kinds({ failedHour: 6, paidHour: 40 })).toEqual([]);
    expect(kinds({ failedHour: 6, paidHour: 1 })).toEqual(["payments"]);
    expect(kinds({ webhooksHour: 3 })).toEqual(["payment-messages"]);
  });
  it("names the part that stopped", () => {
    expect(kinds({ beats: { web: ago(1), jobs: ago(11), sweep: ago(50) } })).toEqual(["stopped:jobs", "stopped:sweep"]);
  });
});
