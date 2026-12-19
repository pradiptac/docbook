import { prisma } from "@docbook/database";
import { previewProductUpdate } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: render a product update without sending it. */
export async function POST(request: Request) {
  return meRoute(async () => previewProductUpdate(prisma, await readJson(request)), { roles: ["SUPER_ADMIN"] });
}
