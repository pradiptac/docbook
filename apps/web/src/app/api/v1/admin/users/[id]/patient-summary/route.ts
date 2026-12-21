import { connection } from "next/server";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { loadAdminPatientSummary } from "./summary";

type Ctx = { params: Promise<{ id: string }> };

/** Read-only patient summary for admins (visit counts by month, family names, insurance and ABHA yes/no, last and next visit). No clinical notes. */
export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const { id } = await ctx.params;
    const summary = await loadAdminPatientSummary(id, new Date());
    if (!summary) {
      return Response.json(
        { code: "NOT_FOUND", message: "User not found." },
        { status: 404, headers: { "cache-control": "private, no-store" } },
      );
    }
    return Response.json(summary, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
