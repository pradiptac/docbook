import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getEntitlements,
  getOwnedClinic,
  toPlanDto,
  toSubscriptionDto,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const clinic = await getOwnedClinic(prisma, authed.userId);
    if (!clinic) {
      return Response.json(
        { code: "CLINIC_NOT_FOUND", message: "Clinic profile not started." },
        { status: 404 },
      );
    }
    const result = await getEntitlements(prisma, {
      kind: "clinic",
      clinicId: clinic.id,
    });
    return Response.json(
      {
        plan: result.plan ? toPlanDto(result.plan) : null,
        subscription: result.subscription
          ? toSubscriptionDto(result.subscription)
          : null,
        entitlements: result.entitlements,
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
