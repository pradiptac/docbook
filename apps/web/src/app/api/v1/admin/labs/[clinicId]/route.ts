import { prisma } from "@docbook/database";
import { AuthorizationError, setClinicLab } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: turn a clinic's partner lab flag on or off `{ isLab }`. */
export async function PUT(request: Request, { params }: { params: Promise<{ clinicId: string }> }) {
  const { clinicId } = await params;
  return meRoute(
    async (userId) => {
      const body = await readJson(request);
      if (typeof body.isLab !== "boolean") throw new AuthorizationError("VALIDATION_ERROR", "Send isLab as true or false.", 400);
      return setClinicLab(prisma, userId, clinicId, body.isLab);
    },
    { roles: ["SUPER_ADMIN"] },
  );
}
