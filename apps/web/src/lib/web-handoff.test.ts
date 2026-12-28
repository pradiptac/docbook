import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import { isHandoffPath } from "@/lib/session-cookie";
import { createWebHandoff, redeemWebHandoff, WEB_HANDOFF_TTL_MS } from "@/lib/web-handoff";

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
