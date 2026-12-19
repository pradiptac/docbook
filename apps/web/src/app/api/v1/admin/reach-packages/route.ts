import { prisma } from "@docbook/database";
import { listReachPackagesAdmin, saveReachPackage } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: sponsored listing view packages. */
export async function GET() {
  return meRoute(() => listReachPackagesAdmin(prisma), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: add a views package `{ name, views, pricePaise, city?, specialityId?, validityDays }`. */
export async function POST(request: Request) {
  return meRoute(async (userId) => saveReachPackage(prisma, userId, null, await readJson(request)), { roles: ["SUPER_ADMIN"], status: 201 });
}
