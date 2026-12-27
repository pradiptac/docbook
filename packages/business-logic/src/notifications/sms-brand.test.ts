import { prisma } from "@docbook/database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestPhoneOtp } from "../auth/phone-otp";
import { bustSettingCache } from "../settings/service";
import * as provider from "./sms-provider";

const KEY = "sms.brand_name";

async function setBrand(value: string | null) {
  if (value === null)
    await prisma.systemSetting.deleteMany({ where: { key: KEY } });
  else
    await prisma.systemSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, value, category: "sms" },
      update: { value },
    });
  await bustSettingCache(KEY);
}

/** A login code sent through a fake provider; returns the SMS text. */
async function loginSms() {
  const phone = `+9198${String(Date.now()).slice(-8)}`;
  const send = vi.fn(async () => ({ provider: "console", id: "t" }));
  vi.spyOn(provider, "getSmsProvider").mockReturnValue({
    name: "console",
    send,
  } as never);
  await requestPhoneOtp(prisma, { phone });
  await prisma.phoneOtpChallenge.deleteMany({ where: { phone } });
  const [message] = send.mock.calls[0] as unknown as [{ body: string }];
  return message.body;
}

describe("name used in SMS texts", () => {
  let before: string | null = null;
  beforeEach(async () => {
    const row = await prisma.systemSetting.findUnique({ where: { key: KEY } });
    before = row?.value ?? null;
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await setBrand(before);
  });

  it("keeps the wording SMS were first sent with until an admin changes it", async () => {
    await setBrand(null);
    expect(await loginSms()).toMatch(
      /^Docbook OTP: \d{6}\. Valid for 10 minutes\.$/,
    );
  });

  it("uses the admin's name once it is set", async () => {
    await setBrand("DoctorX");
    expect(await loginSms()).toMatch(
      /^DoctorX OTP: \d{6}\. Valid for 10 minutes\.$/,
    );
  });
});
