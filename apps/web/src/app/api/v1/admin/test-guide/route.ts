import { prisma } from "@docbook/database";
import { createTestGuideEntry, listAdminTestGuide } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: every test in the guide, hidden ones too. */
export async function GET() {
  return meRoute(() => listAdminTestGuide(prisma), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: add a test. */
export async function POST(request: Request) {
  return meRoute(async (userId) => createTestGuideEntry(prisma, userId, await readJson(request)), { roles: ["SUPER_ADMIN"], status: 201 });
}
