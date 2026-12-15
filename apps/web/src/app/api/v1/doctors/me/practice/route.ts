import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { savePracticeLocation, toDoctorDto } from "@docbook/business-logic";
import { doctorPracticeSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function PUT(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = doctorPracticeSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid practice location.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const doctor = await savePracticeLocation(
      prisma,
      authed.userId,
      parsed.data,
    );
    return Response.json(toDoctorDto(doctor), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
