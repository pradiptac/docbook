import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { bookForPatient, toAppointmentDto } from "@docbook/business-logic";
import { bookForPatientSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/**
 * Book a visit on a patient's behalf: the doctor, the doctor's assistant
 * (booking permission), or the owner or staff of the clinic it is at.
 */
export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const parsed = bookForPatientSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Check the booking details.", details: parsed.error.flatten() },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const row = await bookForPatient(prisma, authz.userId, parsed.data);
    return Response.json(toAppointmentDto(row), { status: 201, headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
