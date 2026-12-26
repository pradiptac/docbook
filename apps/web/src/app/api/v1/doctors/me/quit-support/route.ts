import { prisma } from "@docbook/database";
import { doctorQuitCare, updateDoctorQuitCare } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan N2: your patients who are trying to quit tobacco, who may need a call, recent patients you can start a plan with, and the dependence questions. */
export async function GET() {
  return meRoute((userId) => doctorQuitCare(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Plan N2: `{ action: "start", patientUserId, products, perDay, costPerDay, quitDate, reasons, answers? }`, `{ action: "dependence", patientUserId, answers }` or `{ action: "call", patientUserId, outcome: "well" | "hard" | "using" | "no_answer" | "message", note? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) =>
      updateDoctorQuitCare(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
