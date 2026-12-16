import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getCurrentSubscription,
  getDoctorByUserId,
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
    const sub = await getCurrentSubscription(prisma, {
      kind: "doctor",
      doctorProfileId: doctor.id,
    });
    return Response.json(sub ? toSubscriptionDto(sub) : null, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
