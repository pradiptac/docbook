import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createOpdCounter, listOpdCounters } from "@docbook/business-logic";
import { createOpdCounterSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const counters = await listOpdCounters(prisma, authz.userId);
    return Response.json(
      { counters },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = createOpdCounterSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid OPD counter.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const counter = await createOpdCounter(prisma, authz.userId, parsed.data);
    return Response.json(counter, {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
