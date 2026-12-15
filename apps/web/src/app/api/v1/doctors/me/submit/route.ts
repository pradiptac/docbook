import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { submitDoctorForReview, toDoctorDto } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const doctor = await submitDoctorForReview(prisma, authed.userId);
    return Response.json(toDoctorDto(doctor), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
