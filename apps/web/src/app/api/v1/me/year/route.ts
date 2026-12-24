import { prisma } from "@docbook/database";
import { patientYear, reviewYear } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Your year in health: visits, readings, vaccines, points and a next step. Query: `y`. */
export async function GET(request: Request) {
  const y = Number(new URL(request.url).searchParams.get("y")) || reviewYear();
  return meRoute((userId) =>
    patientYear(prisma, userId, Math.min(Math.max(y, 2000), 2100)),
  );
}
