import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getHomeVisitSettings, updateHomeVisitSettings } from "@docbook/business-logic";
import { homeVisitSettingsSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const NO_STORE = { "cache-control": "private, no-store" };

/** The signed-in doctor's home visit settings. */
export async function GET() {
  await connection();
  const authed = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    return Response.json(await getHomeVisitSettings(prisma, authed.userId), { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}

export async function PUT(request: Request) {
  await connection();
  const authed = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const parsed = homeVisitSettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Check the home visit settings.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    return Response.json(await updateHomeVisitSettings(prisma, authed.userId, parsed.data), { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}
