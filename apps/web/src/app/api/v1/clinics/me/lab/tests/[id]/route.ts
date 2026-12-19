import { prisma } from "@docbook/database";
import { saveLabTest } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Lab staff: edit a test (turn it off with `isActive: false`). */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute(async (userId) => saveLabTest(prisma, userId, id, await readJson(request)));
}
