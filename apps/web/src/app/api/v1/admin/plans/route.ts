import { connection } from "next/server";
import type { PlanAudience } from "@docbook/database";
import { prisma } from "@docbook/database";
import { createAdminPlan, listAdminPlans } from "@docbook/business-logic";
import { adminPlanCreateSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const audienceParam = new URL(request.url).searchParams.get("audience");
    const audience =
      audienceParam === "DOCTOR" || audienceParam === "CLINIC"
        ? (audienceParam as PlanAudience)
        : undefined;
    const plans = await listAdminPlans(prisma, audience);
    return Response.json({ plans }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = adminPlanCreateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid plan payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const plan = await createAdminPlan(prisma, parsed.data, authz.userId);
    return Response.json(
      { plan },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
