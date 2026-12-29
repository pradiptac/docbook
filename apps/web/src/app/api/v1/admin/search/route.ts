import { prisma } from "@docbook/database";
import { adminSearch } from "@docbook/business-logic";
import { adminSearchParts } from "@/lib/admin-search-parts";
import { meRoute } from "@/lib/me-route";

/** Super Admin: records matching `q`, or without `q` the parts inside admin pages, for the Ctrl+K search. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q");
  return meRoute(async () => (q === null ? { parts: adminSearchParts() } : { results: await adminSearch(prisma, q) }), {
    roles: ["SUPER_ADMIN"],
  });
}
