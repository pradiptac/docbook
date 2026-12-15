import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listSandboxCatcherEvents } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const url = new URL(request.url);
  const tenantKey = url.searchParams.get("tenant") ?? undefined;
  const limit = Number(url.searchParams.get("limit") ?? "50");

  try {
    const events = await listSandboxCatcherEvents(prisma, {
      tenantKey,
      limit: Number.isFinite(limit) ? limit : 50,
    });
    return Response.json(
      { events },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
