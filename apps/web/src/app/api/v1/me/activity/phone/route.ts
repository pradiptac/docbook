import { prisma } from "@docbook/database";
import { connectPhone, disconnectPhone, phoneHealthView } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const roles = { roles: ["PATIENT" as const] };

/** Phone sync: whether it is on, the connected phone, and whether synced data is kept. */
export async function GET() {
  return meRoute((userId) => phoneHealthView(prisma, userId), roles);
}

/** Connect this phone or change what it may read: `{ platform: "health_connect"|"apple_health", deviceId, kinds }`. 409 when another phone is connected. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => connectPhone(prisma, userId, await readJson(request)), roles);
}

/** Disconnect the phone. `?data=1` also deletes everything it sent. */
export async function DELETE(request: Request) {
  const data = new URL(request.url).searchParams.get("data") === "1";
  return meRoute((userId) => disconnectPhone(prisma, userId, data), roles);
}
