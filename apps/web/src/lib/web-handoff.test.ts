import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@docbook/database";
import { isHandoffPath } from "@/lib/session-cookie";
import { createWebHandoff, isAppWebView, redeemWebHandoff, WEB_HANDOFF_TTL_MS } from "@/lib/web-handoff";

const state = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => undefined }));
vi.mock("@/lib/session", () => ({ getSession: async () => (state.userId ? { user: { id: state.userId } } : null) }));

const CHROME = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const WEBVIEW = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36";
const IOS_WEBVIEW = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const IOS_SAFARI = `${IOS_WEBVIEW.replace("Mobile/15E148", "Version/18.0 Mobile/15E148 Safari/604.1")}`;

describe("isHandoffPath", () => {
  it("accepts portal paths only", () => {
    expect(isHandoffPath("/patient/invoices")).toBe(true);
    expect(isHandoffPath("/pay/abc?x=1")).toBe(true);
    expect(isHandoffPath("/doctor")).toBe(true);
    expect(isHandoffPath("/partner/tourism/business")).toBe(true);
    expect(isHandoffPath("/coordinator/tourism/abc")).toBe(true);
    for (const bad of ["//evil.com/patient", "https://evil.com/patient", "/patient/../api", "/\\evil", "/api/v1/me", "/patientx", "", 3]) {
      expect(isHandoffPath(bad)).toBe(false);
    }
  });
});

describe("web handoff codes", () => {
  const token = `test-handoff-${Date.now()}`;
  afterAll(async () => {
    await prisma.verification.deleteMany({ where: { value: token } });
  });

  it("redeems once, then never again", async () => {
    const code = await createWebHandoff(prisma, token);
    const stored = await prisma.verification.findFirst({ where: { value: token } });
    expect(stored?.identifier).not.toContain(code); // only a hash of the code is kept
    const [a, b] = await Promise.all([redeemWebHandoff(prisma, code), redeemWebHandoff(prisma, code)]);
    expect([a, b].filter(Boolean)).toEqual([token]);
    expect(await redeemWebHandoff(prisma, code)).toBeNull();
  });

  it("rejects expired and malformed codes", async () => {
    const code = await createWebHandoff(prisma, token, new Date(Date.now() - WEB_HANDOFF_TTL_MS - 1000));
    expect(await redeemWebHandoff(prisma, code)).toBeNull();
    expect(await redeemWebHandoff(prisma, "short")).toBeNull();
  });
});

describe("using a handoff link", () => {
  const userId = `handoff_${randomUUID()}`;
  const token = randomUUID();
  beforeAll(async () => {
    await prisma.user.create({ data: { id: userId, name: "Handoff", email: `${userId}@example.com` } });
    await prisma.session.create({ data: { id: randomUUID(), token, userId, expiresAt: new Date(Date.now() + 3_600_000), updatedAt: new Date() } });
  });
  afterAll(async () => {
    await prisma.verification.deleteMany({ where: { value: token } });
    await prisma.user.delete({ where: { id: userId } });
  });
  async function open(headers: Record<string, string>, code?: string) {
    const { GET } = await import("@/app/api/v1/auth/web-handoff/redeem/route");
    code ??= await createWebHandoff(prisma, token);
    const res = await GET(new Request(`http://localhost/api/v1/auth/web-handoff/redeem?code=${code}&next=/patient/invoices`, { headers }));
    return { code, status: res.status, to: res.headers.get("location"), signsIn: Boolean(res.headers.get("set-cookie")) };
  }
  const IN = { status: 303, to: "/patient/invoices", signsIn: true };

  it("tells the app's web screen from a browser", () => {
    expect([WEBVIEW, IOS_WEBVIEW, CHROME, IOS_SAFARI, null].map(isAppWebView)).toEqual([true, true, false, false, false]);
  });

  it("signs in the app's web screen, also over an account left there", async () => {
    state.userId = null;
    expect(await open({ "user-agent": WEBVIEW, "sec-fetch-site": "none" })).toMatchObject(IN);
    expect(await open({ "user-agent": IOS_WEBVIEW })).toMatchObject(IN);
    state.userId = "somebody-else";
    expect(await open({ "user-agent": WEBVIEW, "sec-fetch-site": "none" })).toMatchObject(IN);
  });

  it("does nothing when another website opens it, and the link stays usable", async () => {
    state.userId = null;
    const blocked = await open({ "user-agent": CHROME, "sec-fetch-site": "cross-site" });
    expect(blocked).toMatchObject({ status: 303, to: "/login?next=%2Fpatient%2Finvoices", signsIn: false });
    expect(await open({ "user-agent": CHROME, "sec-fetch-site": "none" }, blocked.code)).toMatchObject(IN);
  });

  it("leaves somebody else's sign-in in a browser alone", async () => {
    state.userId = "somebody-else";
    expect(await open({ "user-agent": CHROME })).toMatchObject({ status: 409, signsIn: false });
    state.userId = userId;
    expect(await open({ "user-agent": CHROME })).toMatchObject(IN);
  });
});
