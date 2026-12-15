import type { PrismaClient } from "@docbook/database";
import type { RegisterDeviceInput } from "@docbook/validation";

export async function registerUserDevice(
  db: PrismaClient,
  userId: string,
  input: RegisterDeviceInput,
) {
  return db.userDevice.upsert({
    where: { token: input.token },
    create: {
      userId,
      token: input.token,
      platform: input.platform,
      appVersion: input.appVersion,
    },
    update: {
      userId,
      platform: input.platform,
      appVersion: input.appVersion,
    },
  });
}

export async function unregisterUserDevice(
  db: PrismaClient,
  userId: string,
  token: string,
) {
  await db.userDevice.deleteMany({
    where: { userId, token },
  });
}

export async function listUserDeviceTokens(db: PrismaClient, userId: string) {
  const rows = await db.userDevice.findMany({
    where: { userId },
    select: { token: true, platform: true },
  });
  return rows;
}
