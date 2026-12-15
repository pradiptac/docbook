import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  ensureOwnedClinic,
  getOwnedClinic,
  toClinicDto,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const clinic = await getOwnedClinic(prisma, authed.userId);
  if (!clinic) {
    return Response.json(
      { code: "CLINIC_NOT_FOUND", message: "Clinic profile not started." },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  return Response.json(toClinicDto(clinic), {
    headers: { "cache-control": "private, no-store" },
  });
}

/** Start or resume clinic onboarding (idempotent; one owned clinic for MVP). */
export async function POST() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const clinic = await ensureOwnedClinic(prisma, {
      id: authed.userId,
      name: authed.me.user.name,
      email: authed.me.user.email,
    });
    return Response.json(toClinicDto(clinic), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
