import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createInsuranceProvider, listInsuranceProviders } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Admin list of insurers, TPAs and government schemes (seeds defaults once). */
export async function GET() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const rows = await listInsuranceProviders(prisma, { seed: true });
    return Response.json({ results: rows }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const body = await request.json().catch(() => null);
    const row = await createInsuranceProvider(prisma, body, authed.userId);
    return Response.json(row, { status: 201, headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
