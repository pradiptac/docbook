import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listClinicDoctorSchedules,
  upsertClinicDoctorSchedule,
} from "@docbook/business-logic";
import { upsertClinicDoctorScheduleSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser([
    "CLINIC_OWNER",
    "DOCTOR",
    "SUPER_ADMIN",
  ]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;

  try {
    const schedules = await listClinicDoctorSchedules(
      prisma,
      authz.userId,
      id,
    );
    return Response.json(
      { schedules },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser([
    "CLINIC_OWNER",
    "DOCTOR",
    "SUPER_ADMIN",
  ]);
  if (authz instanceof Response) return authz;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = upsertClinicDoctorScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid clinic doctor schedule.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const schedule = await upsertClinicDoctorSchedule(
      prisma,
      authz.userId,
      id,
      parsed.data,
    );
    return Response.json(schedule, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request, context: Ctx) {
  return PUT(request, context);
}
