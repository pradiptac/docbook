import { prisma } from "@docbook/database";
import {
  clinicYear,
  ownedClinicIdOrThrow,
  reviewYear,
} from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { yearCardImage } from "@/lib/year-card";

/** PNG share card of the owner's clinic year. Query: `y`. */
export async function GET(request: Request) {
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const clinicId = await ownedClinicIdOrThrow(prisma, authz.userId);
    const clinic = await prisma.clinic.findUniqueOrThrow({
      where: { id: clinicId },
      select: { name: true },
    });
    const y =
      Number(new URL(request.url).searchParams.get("y")) || reviewYear();
    const r = await clinicYear(
      prisma,
      clinicId,
      Math.min(Math.max(y, 2000), 2100),
    );
    return yearCardImage({
      title: `Our ${r.year}`,
      subtitle: clinic.name,
      stats: r.stats,
    });
  } catch (e) {
    return jsonError(e);
  }
}
