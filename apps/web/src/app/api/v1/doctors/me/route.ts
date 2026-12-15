import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  ensureDoctorProfile,
  getDoctorByUserId,
  toDoctorDto,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const doctor = await getDoctorByUserId(prisma, authed.userId);
  if (!doctor) {
    return Response.json(
      { code: "DOCTOR_NOT_FOUND", message: "Doctor profile not started." },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  return Response.json(toDoctorDto(doctor), {
    headers: { "cache-control": "private, no-store" },
  });
}

/** Start or resume doctor onboarding (idempotent). */
export async function POST() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const doctor = await ensureDoctorProfile(prisma, {
      id: authed.userId,
      name: authed.me.user.name,
    });
    return Response.json(toDoctorDto(doctor), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
