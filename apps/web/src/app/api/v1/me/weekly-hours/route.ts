import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { saveWeeklyHours } from "@docbook/business-logic";
import { doctorWeeklyHoursSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Replace the signed-in doctor's weekly hours at their own chamber. */
export async function PUT(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["DOCTOR"]);
  if (authed instanceof Response) return authed;
  const parsed = doctorWeeklyHoursSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Invalid hours.", details: parsed.error.flatten() },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const weeklyAvailability = await saveWeeklyHours(prisma, authed.userId, parsed.data.weeklyAvailability);
    return Response.json({ weeklyAvailability }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
