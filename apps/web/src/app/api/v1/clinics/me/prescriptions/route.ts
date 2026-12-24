import { prisma } from "@docbook/database";
import {
  listClinicPrescriptions,
  ownedClinicIdOrThrow,
  prescriptionReport,
  rxReportPeriod,
} from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/**
 * Prescriptions written at the owner's clinic, read-only, with a report.
 * Query: `days` (7, 30 or 90), `doctor` (doctor profile id), `q` (patient, medicine or RX number).
 */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  return meRoute(
    async (userId) => {
      const clinicId = await ownedClinicIdOrThrow(prisma, userId);
      const days = rxReportPeriod(sp.get("days"));
      const doctorProfileId = sp.get("doctor") || null;
      const [report, prescriptions] = await Promise.all([
        prescriptionReport(prisma, { clinicId, doctorProfileId }, days),
        listClinicPrescriptions(prisma, clinicId, {
          doctorProfileId,
          days,
          q: sp.get("q"),
        }),
      ]);
      return { report, prescriptions };
    },
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}
