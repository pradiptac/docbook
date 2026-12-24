import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  doctorYear,
  reviewYear,
} from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { yearCardImage } from "@/lib/year-card";

/** PNG share card of the signed-in doctor's year in practice. Query: `y`. */
export async function GET(request: Request) {
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  try {
    const d = await prisma.doctorProfile.findUnique({
      where: { userId: authz.userId },
      select: { id: true, displayName: true, user: { select: { name: true } } },
    });
    if (!d)
      throw new AuthorizationError(
        "DOCTOR_NOT_FOUND",
        "Doctor profile not found.",
        404,
      );
    const y =
      Number(new URL(request.url).searchParams.get("y")) || reviewYear();
    const r = await doctorYear(prisma, d.id, Math.min(Math.max(y, 2000), 2100));
    const name = d.displayName?.trim() || d.user.name;
    return yearCardImage({
      title: `My ${r.year} in practice`,
      subtitle: /^dr\.?\s/i.test(name) ? name : `Dr ${name}`,
      stats: r.stats,
    });
  } catch (e) {
    return jsonError(e);
  }
}
