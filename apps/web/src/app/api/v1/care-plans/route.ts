import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listCarePlansForPatients } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

/** Patient care plans on sale (`enabled: false` and no plans while the feature is off). */
export async function GET() {
  await connection();
  try {
    return Response.json(await listCarePlansForPatients(prisma), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
