import { describe, expect, it } from "vitest";
import { confirmBlock, verifyVisitActionToken, visitActionLink, visitActionToken } from "./confirmation";

const id = "cmabc123def456ghi789";
const now = new Date("2026-12-21T10:00:00Z");
const later = new Date("2026-12-22T10:30:00Z");

describe("visit action token", () => {
  it("round-trips", () => {
    const t = visitActionToken(id, later);
    const v = verifyVisitActionToken(t, now);
    expect(v?.appointmentId).toBe(id);
    expect(Math.abs(v!.expiresAt.getTime() - later.getTime())).toBeLessThan(1000);
  });
  it("expires at the visit end", () => {
    const t = visitActionToken(id, later);
    expect(verifyVisitActionToken(t, new Date(later.getTime() + 1000))).toBeNull();
  });
  it("rejects tampering", () => {
    const t = visitActionToken(id, later);
    const [a, e, s] = t.split(".");
    expect(verifyVisitActionToken(`${a}x.${e}.${s}`, now)).toBeNull();
    const longer = Math.floor(later.getTime() / 1000 + 86400).toString(36);
    expect(verifyVisitActionToken(`${a}.${longer}.${s}`, now)).toBeNull();
    const flipped = s!.slice(0, -1) + (s!.endsWith("0") ? "1" : "0");
    expect(verifyVisitActionToken(`${a}.${e}.${flipped}`, now)).toBeNull();
    expect(verifyVisitActionToken(t.toUpperCase(), now)).toBeNull();
    expect(verifyVisitActionToken("garbage", now)).toBeNull();
    expect(verifyVisitActionToken("", now)).toBeNull();
  });
  it("is all lowercase", () => {
    const t = visitActionToken(id, later);
    expect(t).toBe(t.toLowerCase());
  });
  it("builds a short link", () => {
    expect(visitActionLink({ id, endsAt: later }, "https://docbook.example/")).toMatch(/^https:\/\/docbook\.example\/v\/[^/]+$/);
  });
});

describe("confirm guard", () => {
  it("allows confirmed future visits only", () => {
    expect(confirmBlock({ status: "CONFIRMED", startsAt: later }, now)).toBeNull();
    expect(confirmBlock({ status: "CANCELLED", startsAt: later }, now)).toBe("state");
    expect(confirmBlock({ status: "HELD", startsAt: later }, now)).toBe("state");
    expect(confirmBlock({ status: "CONFIRMED", startsAt: new Date(now.getTime() - 1) }, now)).toBe("started");
  });
});
