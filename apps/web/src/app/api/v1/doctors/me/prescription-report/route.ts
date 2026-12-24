import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  prescriptionReport,
  rxReportPeriod,
} from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** The doctor's own prescription report. Query: `days` (7, 30 or 90). */
export async function GET(request: Request) {
  const days = rxReportPeriod(new URL(request.url).searchParams.get("days"));
  return meRoute(
    async (userId) => {
      const doctor = await prisma.doctorProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!doctor)
        throw new AuthorizationError(
          "DOCTOR_NOT_FOUND",
          "Doctor profile not found.",
          404,
        );
      return prescriptionReport(prisma, { doctorProfileId: doctor.id }, days);
    },
    { roles: ["DOCTOR", "SUPER_ADMIN"] },
  );
}
