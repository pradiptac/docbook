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
    const users = await listAdminUsers(prisma, { q, role });
    return Response.json({ users }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
