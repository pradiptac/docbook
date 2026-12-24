import { prisma } from "@docbook/database";
import { doctorYear, reviewYear } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";
import { doctorScope } from "@/lib/growth-scope";

/** The signed-in doctor's year in practice. Query: `y`. */
export async function GET(request: Request) {
  const y = Number(new URL(request.url).searchParams.get("y")) || reviewYear();
  return meRoute(
    async (userId) => {
      const scope = await doctorScope(userId);
      return doctorYear(
        prisma,
        (scope as { doctorProfileId: string }).doctorProfileId,
        Math.min(Math.max(y, 2000), 2100),
      );
    },
    { roles: ["DOCTOR"] },
  );
}
