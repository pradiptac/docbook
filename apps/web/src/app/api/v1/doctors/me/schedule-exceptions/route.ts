import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listScheduleExceptions,
  upsertScheduleException,
} from "@docbook/business-logic";
import { upsertScheduleExceptionSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const exceptions = await listScheduleExceptions(prisma, authz.userId);
    return Response.json(
      { exceptions },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = upsertScheduleExceptionSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid schedule exception.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const exception = await upsertScheduleException(
      prisma,
      authz.userId,
      parsed.data,
    );
    return Response.json(exception, {
      status: parsed.data.id ? 200 : 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
