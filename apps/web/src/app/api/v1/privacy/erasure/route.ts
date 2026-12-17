import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { requestDataErasure } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function POST() {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;

  try {
    const request = await requestDataErasure(prisma, authz.userId);
    return Response.json(request, {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
