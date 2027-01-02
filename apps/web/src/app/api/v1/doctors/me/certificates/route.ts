import { prisma } from "@docbook/database";
import {
  issueCertificate,
  listDoctorCertificates,
  listVisitCertificates,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Certificates issued for one visit (`?appointmentId=`), or all you have issued, newest first, with the patient and visit. */
export async function GET(request: Request) {
  const appointmentId =
    new URL(request.url).searchParams.get("appointmentId") ?? "";
  return meRoute(
    (userId) =>
      appointmentId
        ? listVisitCertificates(prisma, { userId }, appointmentId)
        : listDoctorCertificates(prisma, userId),
    { roles: ["DOCTOR"] },
  );
}

/**
 * Issue a sick-leave or fitness certificate for a visit.
 * Body: `appointmentId`, `kind` (SICK_LEAVE | FITNESS), `restFrom`, `restTo` or `fitFrom` (YYYY-MM-DD), `diagnosis`, `remarks`.
 */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    (userId) =>
      issueCertificate(prisma, userId, String(body.appointmentId ?? ""), body),
    {
      roles: ["DOCTOR"],
      status: 201,
    },
  );
}
