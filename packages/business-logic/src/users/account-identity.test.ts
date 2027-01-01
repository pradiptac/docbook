import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import type { EmailMessage } from "../notifications/provider";
import { createConsoleEmailProvider } from "../notifications/provider";
import {
  confirmAccountEmail,
  confirmAccountPhone,
  readAccountPhoto,
  removeAccountPhoto,
  requestAccountEmailCode,
  requestAccountPhoneCode,
  setAccountPhoto,
} from "./account-identity";
import { getMePayload } from "./me";

const tag = `acct${Date.now()}`;
const num = (d: number) => `${d}${String(Date.now()).slice(-9)}`;
const ids: string[] = [];
const person = async (data: { email?: string; phone?: string; phoneVerifiedAt?: Date; emailVerified?: boolean } = {}) => {
  const id = `${tag}_${randomUUID().slice(0, 8)}`;
  ids.push(id);
  return prisma.user.create({ data: { id, name: "Test Person", email: `${id}@example.com`, ...data } });
};

describe("account photo, email and mobile", () => {
  let me: Awaited<ReturnType<typeof person>>;
  beforeAll(async () => {
    me = await person();
  });
  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  });

  it("keeps a redrawn photo, shows it, and removes it", async () => {
    const png = await sharp({ create: { width: 900, height: 900, channels: 3, background: "#0f766e" } }).png().toBuffer();
    const { image } = await setAccountPhoto(prisma, me.id, png);
    expect(image).toMatch(/^\/api\/v1\/me\/photo\?v=/);
    const photo = await readAccountPhoto(prisma, me.id);
    expect(photo && "body" in photo ? (await sharp(photo.body).metadata()).width : 0).toBe(640);
    expect((await getMePayload(prisma, me.id))?.user.hasOwnPhoto).toBe(true);
    await removeAccountPhoto(prisma, me.id);
    expect(await readAccountPhoto(prisma, me.id)).toBeNull();
    await expect(setAccountPhoto(prisma, me.id, Buffer.from("<svg onload=alert(1)>"))).rejects.toThrow();
  });

  it("marks the email verified only with its code", async () => {
    const sink: EmailMessage[] = [];
    await requestAccountEmailCode(prisma, me.id, "someone.else@example.com", { email: createConsoleEmailProvider(sink) });
    expect(sink[0]?.to).toBe(me.email); // never the address that was typed
    await expect(confirmAccountEmail(prisma, me.id, "000000")).rejects.toMatchObject({ code: "CODE_INVALID" });
    await confirmAccountEmail(prisma, me.id, sink[0]!.subject.slice(0, 6));
    expect((await prisma.user.findUnique({ where: { id: me.id } }))?.emailVerified).toBe(true);
  });

  it("lets a mobile-only account add an email, but not one that is taken", async () => {
    const otp = await person({ email: `phone_${tag}@otp.docbook.local`, emailVerified: true });
    const before = await getMePayload(prisma, otp.id);
    expect(before?.user.emailIsPlaceholder).toBe(true);
    const taken = await requestAccountEmailCode(prisma, otp.id, me.email);
    await expect(confirmAccountEmail(prisma, otp.id, taken.debugCode)).rejects.toMatchObject({ code: "EMAIL_TAKEN" });
    const ok = await requestAccountEmailCode(prisma, otp.id, `${tag}.new@example.com`);
    await confirmAccountEmail(prisma, otp.id, ok.debugCode);
    expect((await getMePayload(prisma, otp.id))?.user).toMatchObject({ email: `${tag}.new@example.com`, emailVerified: true, emailIsPlaceholder: false });
  });

  it("saves a proven number, frees one that was only typed, and never takes a proven one", async () => {
    const typed = num(9);
    const proven = num(8);
    const other = await person({ phone: typed });
    await person({ phone: `+91${proven}`, phoneVerifiedAt: new Date() });

    const a = await requestAccountPhoneCode(prisma, me.id, typed);
    await confirmAccountPhone(prisma, me.id, { phone: typed, code: a.debugCode });
    expect((await getMePayload(prisma, me.id))?.user).toMatchObject({ phone: `+91${typed}`, phoneVerified: true });
    expect((await prisma.user.findUnique({ where: { id: other.id } }))?.phone).toBeNull();

    const b = await requestAccountPhoneCode(prisma, me.id, proven);
    await expect(confirmAccountPhone(prisma, me.id, { phone: proven, code: b.debugCode })).rejects.toMatchObject({ code: "PHONE_TAKEN" });
    expect((await prisma.user.findUnique({ where: { id: me.id } }))?.phone).toBe(`+91${typed}`);
  });
});
