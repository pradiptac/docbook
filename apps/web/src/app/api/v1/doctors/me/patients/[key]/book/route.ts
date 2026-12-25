import { prisma } from "@docbook/database";
import { getPatientBook, savePatientBook } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ key: string }> };

/** Your private tags and note for this patient. Only you see them. */
export async function GET(_request: Request, context: Ctx) {
  const { key } = await context.params;
  return meRoute(
    (userId) => getPatientBook(prisma, userId, decodeURIComponent(key)),
    { roles: ["DOCTOR"] },
  );
}

/** `{ tags?: string[], note?: string }` (send only what changed). */
export async function PUT(request: Request, context: Ctx) {
  const { key } = await context.params;
  const b = await readJson(request);
  return meRoute(
    (userId) =>
      savePatientBook(prisma, userId, decodeURIComponent(key), {
        tags: "tags" in b ? b.tags : undefined,
        note: "note" in b ? b.note : undefined,
      }),
    { roles: ["DOCTOR"] },
  );
}
