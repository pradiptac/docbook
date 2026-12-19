import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listInstantConsultOptions } from "@docbook/business-logic";

/** Public: concerns and specialities with their instant consult price and doctors online now. */
export async function GET() {
  await connection();
  const data = await listInstantConsultOptions(prisma);
  return Response.json(data, { headers: { "cache-control": "public, max-age=30" } });
}
