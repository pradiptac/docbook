import { prisma } from "@docbook/database";
import { listOpinionDoctors } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Doctors who give written second opinions, cheapest first. Query: `q` (name or speciality). */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q");
  return meRoute(() =>
    listOpinionDoctors(prisma, { q }).then((items) => ({ items })),
  );
}
