import { prisma } from "@docbook/database";
import { activityDoctors, dropActivityTarget, shareActivity } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

const roles = { roles: ["PATIENT" as const] };

/** Doctors you have seen: whether each sees your weekly activity summary, and the target each set. */
export async function GET() {
  return meRoute((userId) => activityDoctors(prisma, userId), roles);
}

/** Share the weekly activity summary with a doctor, or stop: `{ doctorId, share }`. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => shareActivity(prisma, userId, await readJson(request)), roles);
}

/** Remove a doctor's activity target from your page (`?doctor=`). */
export async function DELETE(request: Request) {
  const doctor = new URL(request.url).searchParams.get("doctor") ?? "";
  return meRoute((userId) => dropActivityTarget(prisma, userId, doctor), roles);
}
