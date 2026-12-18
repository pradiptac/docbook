import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listDemoProfiles } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Demo/QA-flagged doctors and clinics, with what a purge would skip. */
export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const rows = await listDemoProfiles(prisma);
    return Response.json({ results: rows }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
