import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listActiveHealthConcerns } from "@docbook/business-logic";

/** Public list of problems and body areas, each mapped to a speciality (for the problem finder). */
export async function GET() {
  await connection();
  const rows = await listActiveHealthConcerns(prisma).catch(() => []);
  return Response.json(
    {
      items: rows.map((c) => ({
        slug: c.slug,
        name: c.name,
        hindiName: c.hindiName,
        kind: c.kind,
        icon: c.icon,
        speciality: c.speciality,
      })),
    },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
