import { prisma } from "@docbook/database";
import { patientYear, reviewYear } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { yearCardImage } from "@/lib/year-card";

/** PNG share card of your year in health (counts only). Query: `y`. */
export async function GET(request: Request) {
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  try {
    const now = new Date();
    const y =
      Number(new URL(request.url).searchParams.get("y")) || reviewYear(now);
    const r = await patientYear(
      prisma,
      authz.userId,
      Math.min(Math.max(y, 2000), 2100),
      now,
    );
    return yearCardImage({
      title: `My ${r.year} in health`,
      subtitle: "Looking after myself and my family",
      stats: r.stats,
    });
  } catch (e) {
    return jsonError(e);
  }
}
