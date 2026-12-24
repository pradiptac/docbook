import { prisma } from "@docbook/database";
import { listDoctorPrograms, startProgram } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Patients on your health programmes, those off target or not logging first. */
export async function GET() {
  return meRoute((userId) => listDoctorPrograms(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/**
 * Start a programme (or update its targets) for the patient of a visit.
 * Body: `appointmentId`, `kind` (diabetes | hypertension | weight | thyroid | pregnancy), `targets`, `logEveryDays`, `note`.
 */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    (userId) =>
      startProgram(prisma, userId, String(body.appointmentId ?? ""), body),
    {
      roles: ["DOCTOR"],
      status: 201,
    },
  );
}
