import { prisma } from "@docbook/database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bustSettingCache, validateSettingValue } from "../settings/service";
import { getInvoiceSeller } from "./seller";

const FIELDS = ["name", "gstin", "address", "email", "phone"];
const key = (f: string) => `payments.invoice_seller_${f}`;

async function set(field: string, value: string) {
  await prisma.systemSetting.upsert({
    where: { key: key(field) },
    create: { key: key(field), value, category: "payments" },
    update: { value },
  });
  await bustSettingCache(key(field));
}

describe("invoice seller", () => {
  let before: { key: string; value: string | null }[] = [];

  const clear = async () => {
    await prisma.systemSetting.deleteMany({
      where: { key: { in: FIELDS.map(key) } },
    });
    for (const f of FIELDS) await bustSettingCache(key(f));
  };

  beforeEach(async () => {
    before = await prisma.systemSetting.findMany({
      where: { key: { in: FIELDS.map(key) } },
      select: { key: true, value: true },
    });
    await clear();
    for (const f of FIELDS) vi.stubEnv(`INVOICE_SELLER_${f.toUpperCase()}`, "");
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await clear();
    if (before.length)
      await prisma.systemSetting.createMany({
        data: before.map((r) => ({ ...r, category: "payments" })),
      });
    for (const f of FIELDS) await bustSettingCache(key(f));
  });

  it("uses the admin's settings over the server's values", async () => {
    vi.stubEnv("INVOICE_SELLER_NAME", "Env Company");
    vi.stubEnv("INVOICE_SELLER_PHONE", "+911234567890");
    await set("name", "Example Private Limited");
    await set("gstin", "22aaaaa0000a1z5");
    await set("address", "Bengaluru, KA");
    expect(await getInvoiceSeller(prisma)).toEqual({
      name: "Example Private Limited",
      gstin: "22AAAAA0000A1Z5",
      address: "Bengaluru, KA",
      email: null,
      phone: "+911234567890",
    });
  });

  it("falls back to the server's value, then to the product name", async () => {
    vi.stubEnv("INVOICE_SELLER_NAME", "Env Company");
    expect((await getInvoiceSeller(prisma)).name).toBe("Env Company");
    vi.stubEnv("INVOICE_SELLER_NAME", "");
    expect((await getInvoiceSeller(prisma)).name).toBe("DoctorX");
  });

  it("checks the GSTIN and email an admin types", () => {
    expect(validateSettingValue(key("gstin"), "22AAAAA0000A1Z5")).toBeNull();
    expect(validateSettingValue(key("gstin"), "12345")).toMatch(/GSTIN/);
    expect(
      validateSettingValue(key("email"), "billing@example.com"),
    ).toBeNull();
    expect(validateSettingValue(key("email"), "billing")).toMatch(/email/);
    expect(validateSettingValue(key("gstin"), "")).toBeNull();
  });
});
