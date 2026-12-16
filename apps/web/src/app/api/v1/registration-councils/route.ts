import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listRegistrationCouncils } from "@docbook/business-logic";

export async function GET() {
  await connection();
  const rows = await listRegistrationCouncils(prisma);
  return Response.json(rows, {
    headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" },
  });
}
