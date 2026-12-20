import { prisma } from "@docbook/database";
import { listLabFilters } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Browse filters: concerns that have tests and the cities partner labs are in. */
export async function GET() {
  return publicRoute(() => listLabFilters(prisma));
}
