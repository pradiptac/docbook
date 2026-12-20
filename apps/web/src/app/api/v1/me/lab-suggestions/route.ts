import { prisma } from "@docbook/database";
import { createLabSuggestion, listDoctorLabSuggestions } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Doctor: lab tests suggested to patients, newest first. */
export async function GET() {
  return meRoute((userId) => listDoctorLabSuggestions(prisma, userId), { roles: ["DOCTOR"] });
}

/** Doctor: suggest tests from one partner lab after a visit `{ appointmentId, testIds, note? }`; the patient gets a one-tap booking link. */
export async function POST(request: Request) {
  return meRoute(async (userId) => createLabSuggestion(prisma, userId, await readJson(request)), { roles: ["DOCTOR"], status: 201 });
}
