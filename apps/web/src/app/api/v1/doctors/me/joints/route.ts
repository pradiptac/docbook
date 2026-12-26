import { prisma } from "@docbook/database";
import {
  doctorJointCare,
  updateDoctorJointCare,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan R2: your patients using Easy joints: warning signs, pain going up, few exercise days and quiet patients first, with weekly pain, exercise days, review dates and recent patients to start it for. */
export async function GET() {
  return meRoute((userId) => doctorJointCare(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Plan R2: `{ action: "start", patientUserId, areas: ("knee" \| "back" \| "neck" \| "shoulder" \| "hip" \| "ankle")[], worseWith?, reviewDay?: "YYYY-MM-DD" }`, `{ action: "review", patientUserId, reviewDay: "YYYY-MM-DD" \| null }` or `{ action: "call", patientUserId, outcome: "well" \| "advice" \| "exercises" \| "visit" \| "no_answer" \| "message", note? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) =>
      updateDoctorJointCare(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
