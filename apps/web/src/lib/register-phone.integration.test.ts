import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@docbook/database";

vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => {} }));

const { POST } = await import("@/app/api/v1/auth/register/route");

const run = `regphone${Date.now()}`;
const local = `9${String(Date.now()).slice(-9)}`;
const older = `8${String(Date.now()).slice(-9)}`;

const register = async (n: number, phone?: string) => {
  const res = await POST(
    new Request("http://localhost:3000/api/v1/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-forwarded-for": `10.9.${n}.7` },
      body: JSON.stringify({ name: "Test Person", email: `${run}.${n}@example.com`, password: "abcd1234", phone }),
    }),
  );
  return { status: res.status, body: (await res.json()) as { code?: string; message?: string } };
};

describe("sign-up with a mobile number", () => {
  afterAll(() => prisma.user.deleteMany({ where: { email: { startsWith: run } } }));

  it("keeps one account per number, however it is typed, and says so", async () => {
    expect((await register(1, local)).status).toBe(201);
    const saved = await prisma.user.findFirst({ where: { email: `${run}.1@example.com` } });
    expect(saved?.phone).toBe(`+91${local}`);

    for (const [i, typed] of [local, `+91${local}`, `0${local}`].entries()) {
      const again = await register(2 + i, typed);
      expect(again).toMatchObject({ status: 422, body: { code: "PHONE_TAKEN" } });
      expect(again.body.message).toMatch(/already used by another account/);
    }
  });

  it("also finds numbers older accounts saved without +91", async () => {
    expect((await register(6)).status).toBe(201);
    await prisma.user.updateMany({ where: { email: `${run}.6@example.com` }, data: { phone: older } });
    expect(await register(7, older)).toMatchObject({ status: 422, body: { code: "PHONE_TAKEN" } });
  });

  it("lets people leave the number out", async () => {
    expect((await register(8, "")).status).toBe(201);
  });
});
