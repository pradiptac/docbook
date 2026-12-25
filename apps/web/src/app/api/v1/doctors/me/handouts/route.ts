import { prisma } from "@docbook/database";
import { createHandout, listDoctorHandouts } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Built-in leaflets (English and Hindi) and the ones you wrote. */
export async function GET() {
  return meRoute((userId) => listDoctorHandouts(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/**
 * Write a leaflet. Body: `title`, `bodyEn`, optional `titleHi`, `bodyHi`, `tags` (array or comma list).
 * Bodies: "## " starts a heading, "- " a bullet; other lines are paragraphs.
 */
export async function POST(request: Request) {
  const b = await readJson(request);
  return meRoute((userId) => createHandout(prisma, userId, b), {
    roles: ["DOCTOR"],
    status: 201,
  });
}
