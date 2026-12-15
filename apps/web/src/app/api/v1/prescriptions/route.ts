import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createPrescription,
  listDoctorPrescriptions,
  listPatientPrescriptions,
  toPrescriptionDto,
} from "@docbook/business-logic";
import { createPrescriptionSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";
import { getCurrentUserContext } from "@/lib/session";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const ctx = await getCurrentUserContext();
    const roles = ctx?.roles ?? [];
    if (roles.includes("DOCTOR")) {
      const rows = await listDoctorPrescriptions(prisma, authed.userId);
      return Response.json(
        { results: rows.map(toPrescriptionDto) },
        { headers: { "cache-control": "private, no-store" } },
      );
    }
    const rows = await listPatientPrescriptions(prisma, authed.userId);
    return Response.json(
      { results: rows.map(toPrescriptionDto) },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const body = await request.json().catch(() => null);
  const parsed = createPrescriptionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid prescription.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await createPrescription(prisma, authed.userId, parsed.data);
    return Response.json(toPrescriptionDto(row), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
