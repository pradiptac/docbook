import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listInsuranceProviders } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

/** Public: active insurers, TPAs and government schemes (for filters and forms). */
export async function GET() {
  await connection();
  try {
    const rows = await listInsuranceProviders(prisma, { activeOnly: true });
    return Response.json(
      { results: rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, kind: r.kind })) },
      { headers: { "cache-control": "public, max-age=300" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
