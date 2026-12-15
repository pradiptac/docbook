import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getDoctorByUserId,
  getEntitlements,
  toPlanDto,
  toSubscriptionDto,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const doctor = await getDoctorByUserId(prisma, authed.userId);
    if (!doctor) {
      return Response.json(
        { code: "DOCTOR_NOT_FOUND", message: "Doctor profile not started." },
        { status: 404 },
      );
    }
    const result = await getEntitlements(prisma, {
      kind: "doctor",
      doctorProfileId: doctor.id,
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
