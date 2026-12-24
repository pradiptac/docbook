import { prisma } from "@docbook/database";
import { searchMedicines } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/**
 * Medicine suggestions for the prescription writer (three letters or more):
 * the doctor's usual medicines first, then the starter list.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return meRoute(async (userId) => ({ medicines: await searchMedicines(prisma, userId, q) }), {
    roles: ["DOCTOR", "SUPER_ADMIN"],
  });
}
