import { prisma } from "@docbook/database";
import { checkIn, checkOut, myAttendance } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Your own check-in for today and your shifts. */
export async function GET() {
  return meRoute((userId) => myAttendance(prisma, userId), {
    roles: ["CLINIC_OWNER", "CLINIC_STAFF"],
  });
}

/** Check in or out for today. Body: `action` ("in" or "out"). */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    (userId) =>
      body.action === "out"
        ? checkOut(prisma, userId)
        : checkIn(prisma, userId),
    { roles: ["CLINIC_OWNER", "CLINIC_STAFF"] },
  );
}
