import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { submitClinicForReview, toClinicDto } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const clinic = await submitClinicForReview(prisma, authed.userId);
    return Response.json(toClinicDto(clinic), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
