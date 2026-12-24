import { prisma } from "@docbook/database";
import { createReferral, listDoctorReferrals } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Referrals you received (open first) and sent. */
export async function GET() {
  return meRoute((userId) => listDoctorReferrals(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/**
 * Refer the patient of one of your visits to another doctor.
 * Body: `appointmentId`, `toDoctorProfileId`, `reason`, `note?`, `urgency` (routine | soon | urgent), `shareSummary` (default true).
 */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute((userId) => createReferral(prisma, userId, body), {
    roles: ["DOCTOR"],
    status: 201,
  });
}
