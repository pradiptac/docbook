import { connection } from "next/server";
import type { UserRoleName } from "@docbook/database";
import { prisma } from "@docbook/database";
import { listAdminUsers } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const ROLES = new Set([
  "PATIENT",
  "DOCTOR",
  "CLINIC_OWNER",
  "CLINIC_STAFF",
  "SUPER_ADMIN",
  "TOURISM_COORDINATOR",
  "TOURISM_PARTNER",
]);

export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? undefined;
    const roleParam = url.searchParams.get("role");
    const role =
      roleParam && ROLES.has(roleParam)
        ? (roleParam as UserRoleName)
        : undefined;
    const pageParam = Number(url.searchParams.get("page") ?? "1");
    const pageSizeParam = Number(url.searchParams.get("pageSize") ?? "25");
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const pageSize = [10, 25, 50, 100].includes(pageSizeParam)
      ? pageSizeParam
      : 25;
    const result = await listAdminUsers(prisma, {
      q,
      role,
      take: pageSize,
      skip: (page - 1) * pageSize,
    });
    return Response.json(
      {
        users: result.users,
        total: result.total,
        page,
        pageSize,
      },
      {
        headers: { "cache-control": "private, no-store" },
      },
    );
  } catch (error) {
    return jsonError(error);
  }
}
