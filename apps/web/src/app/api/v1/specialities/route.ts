import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listSpecialities } from "@docbook/business-logic";

export async function GET() {
  await connection();
  const rows = await listSpecialities(prisma);
  return Response.json(rows, {
    headers: { "cache-control": "public, max-age=60" },
  });
}
