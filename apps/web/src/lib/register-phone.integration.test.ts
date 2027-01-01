import { afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@docbook/database";

vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => {} }));

const { POST } = await import("@/app/api/v1/auth/register/route");
const code = await import("@/app/api/v1/auth/register/code/route");
const otp = await import("@/app/api/v1/auth/otp/request/route");
const reset = await import("@/app/api/v1/auth/password-reset/route");
const login = await import("@/app/api/v1/auth/login/route");

const run = `regphone${Date.now()}`;
const local = `9${String(Date.now()).slice(-9)}`;
const older = `8${String(Date.now()).slice(-9)}`;

const call = async (fn: (r: Request) => Promise<Response>, body: object, ip: string) => {
  const res = await fn(
    new Request("http://localhost:3000/api", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, body: (await res.json()) as Record<string, string> };
};
const email = (n: number) => `${run}.${n}@example.com`;
const register = async (n: number, phone?: string, codes?: object) => {
  const sent = await call(code.POST, { email: email(n), phone }, `10.9.${n}.7`);
  if (sent.status !== 200) return sent;
  return call(
    POST,
    { name: "Test Person", email: email(n), password: "abcd1234", phone, emailCode: sent.body.debugEmailCode, phoneCode: sent.body.debugPhoneCode, ...codes },
    `10.9.${n}.7`,
  );
};

describe("sign-up with a mobile number", () => {
  afterAll(() => prisma.user.deleteMany({ where: { email: { startsWith: run } } }));

  it("keeps one account per number, however it is typed, and says so", async () => {
    expect((await register(1, local)).status).toBe(201);
    const saved = await prisma.user.findFirst({ where: { email: `${run}.1@example.com` } });
    expect(saved?.phone).toBe(`+91${local}`);
    expect(saved?.emailVerified).toBe(true);
    expect(saved?.phoneVerifiedAt).toBeTruthy();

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

  it("makes no account without the right codes", async () => {
    const phone = `7${String(Date.now()).slice(-9)}`;
    expect(await register(9, phone, { emailCode: undefined })).toMatchObject({ status: 400, body: { code: "CODE_REQUIRED" } });
    expect(await register(9, phone, { emailCode: "000000" })).toMatchObject({ status: 400, body: { code: "CODE_INVALID" } });
    expect(await register(9, phone, { phoneCode: "000000" })).toMatchObject({ status: 400, body: { code: "OTP_INVALID" } });
    expect(await prisma.user.count({ where: { email: email(9) } })).toBe(0);
  });

  it("sends no sign-in SMS to a number without an account, or one never verified", async () => {
    const unknown = `6${String(Date.now()).slice(-9)}`;
    expect(await call(otp.POST, { phone: unknown }, "10.9.20.7")).toMatchObject({ status: 404, body: { code: "ACCOUNT_NOT_FOUND" } });
    expect(await prisma.phoneOtpChallenge.count({ where: { phone: `+91${unknown}` } })).toBe(0);
    expect(await call(otp.POST, { phone: older }, "10.9.20.7")).toMatchObject({ status: 409, body: { code: "PHONE_NOT_VERIFIED" } });
    expect((await call(otp.POST, { phone: local }, "10.9.20.7")).status).toBe(200);
  });

  it("sets a new password by email or mobile, and the old one and old sessions stop", async () => {
    const user = await prisma.user.findFirstOrThrow({ where: { email: email(1) } });
    for (const [who, password] of [[email(1), "newpass11"], [local, "newpass22"]] as const) {
      const sent = await call(reset.POST, { login: who }, "10.9.21.7");
      expect(sent.status).toBe(200);
      expect((await call(reset.PUT, { login: who, code: "000000", password }, "10.9.21.7")).status).toBe(400);
      expect((await call(reset.PUT, { login: who, code: sent.body.debugCode, password: "short" }, "10.9.21.7")).status).toBe(400);
      expect((await call(reset.PUT, { login: who, code: sent.body.debugCode, password }, "10.9.21.7")).status).toBe(200);
      expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
      expect((await call(login.POST, { email: email(1), password: "abcd1234" }, "10.9.21.8")).status).toBe(401);
      expect((await call(login.POST, { email: email(1), password }, "10.9.21.8")).status).toBe(200);
      // A used code does not work twice.
      expect((await call(reset.PUT, { login: who, code: sent.body.debugCode, password: "another11" }, "10.9.21.9")).status).toBe(400);
    }
    expect(await call(reset.POST, { login: "nobody@example.org" }, "10.9.21.9")).toMatchObject({ status: 404, body: { code: "ACCOUNT_NOT_FOUND" } });
  });
});
