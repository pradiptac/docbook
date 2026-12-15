import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  adminGrantPlan,
  toSubscriptionDto,
} from "@docbook/business-logic";
import { adminGrantPlanSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = adminGrantPlanSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid grant payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const subscription = await adminGrantPlan(
      prisma,
      parsed.data,
      authz.userId,
    );
    return Response.json(
      { subscription: toSubscriptionDto(subscription) },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
