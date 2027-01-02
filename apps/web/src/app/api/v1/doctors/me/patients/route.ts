import { prisma } from "@docbook/database";
import { listMyPatients, type MyPatientFilter } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

const FILTERS: readonly MyPatientFilter[] = ["all", "upcoming", "due", "overdue", "lapsed"];

/** Your patients: visits, next visit, follow-ups due and your tags. Query: `q`, `filter` (all, upcoming, due, overdue, lapsed), `tag`. */
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const filter = FILTERS.find((f) => f === p.get("filter"));
  return meRoute((userId) => listMyPatients(prisma, userId, { q: p.get("q") ?? "", filter, tag: p.get("tag"), take: 1000 }), {
    roles: ["DOCTOR"],
  });
}
