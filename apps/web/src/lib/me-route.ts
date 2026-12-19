import { connection } from "next/server";
import type { UserRole } from "@docbook/shared-types";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Signed-in (session) route body: runs `fn` with the user id and returns JSON. */
export async function meRoute<T>(
  fn: (userId: string, roles: UserRole[]) => Promise<T>,
  options: { roles?: UserRole[]; status?: number } = {},
): Promise<Response> {
  await connection();
  const authz = await requireSessionUser(options.roles);
  if (authz instanceof Response) return authz;
  try {
    const data = await fn(authz.userId, authz.roles);
    return Response.json(data ?? { ok: true }, { status: options.status ?? 200, headers: noStore });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ code: "VALIDATION_ERROR", message: "Invalid JSON." }, { status: 400, headers: noStore });
    }
    return jsonError(error);
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = (await request.json()) as unknown;
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}
