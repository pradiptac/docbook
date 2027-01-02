import { prisma } from "@docbook/database";
import { deleteTestGuideEntry, setTestGuideState, updateTestGuideEntry } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ slug: string }> };

/** Super Admin: save the whole text of a test. */
export async function PUT(request: Request, { params }: Ctx) {
  const { slug } = await params;
  return meRoute(async (userId) => updateTestGuideEntry(prisma, userId, slug, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: show or hide, go back to the built-in text, or record a doctor's review. */
export async function PATCH(request: Request, { params }: Ctx) {
  const { slug } = await params;
  return meRoute(async (userId) => setTestGuideState(prisma, userId, slug, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: delete a test an admin added. */
export async function DELETE(_request: Request, { params }: Ctx) {
  const { slug } = await params;
  return meRoute((userId) => deleteTestGuideEntry(prisma, userId, slug), { roles: ["SUPER_ADMIN"] });
}
