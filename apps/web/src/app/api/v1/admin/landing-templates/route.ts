import { connection } from "next/server";
import type { LandingTargetType } from "@docbook/database";
import { prisma } from "@docbook/database";
import { listLandingTemplates } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const url = new URL(request.url);
    const target = url.searchParams.get("target");
    const targetType =
      target === "DOCTOR" ||
      target === "CLINIC" ||
      target === "HOME" ||
      target === "GENERAL"
        ? (target as LandingTargetType)
        : undefined;
    const templates = await listLandingTemplates(prisma, targetType);
    return Response.json(
      { templates },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
