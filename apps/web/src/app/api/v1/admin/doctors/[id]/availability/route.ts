import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getAdminDoctor,
  updateDoctorAvailability,
} from "@docbook/business-logic";
import { adminWeeklyAvailabilitySchema } from "@docbook/validation";
import {
  jsonError,
  requireAuthedUser,
  requireSessionUser,
} from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  try {
    const doctor = await getAdminDoctor(prisma, id);
    return Response.json(
      {
        weeklyAvailability: doctor.weeklyAvailability,
        appointmentDurationMin: doctor.appointmentDurationMin,
        bufferMin: doctor.bufferMin,
        bookingNoticeHours: doctor.bookingNoticeHours,
        advanceBookingDays: doctor.advanceBookingDays,
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = adminWeeklyAvailabilitySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid availability.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const doctor = await updateDoctorAvailability(
      prisma,
      id,
      {
        weeklyAvailability: parsed.data.weeklyAvailability,
        appointmentDurationMin: parsed.data.slotDurationMin,
        bufferMin: parsed.data.bufferMin,
        bookingNoticeHours: parsed.data.bookingNoticeHours,
        advanceBookingDays: parsed.data.advanceBookingDays,
      },
      authz.userId,
    );
    return Response.json(
      { doctor },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
