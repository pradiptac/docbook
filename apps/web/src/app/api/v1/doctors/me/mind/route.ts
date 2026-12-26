import { prisma } from "@docbook/database";
import { doctorMindCare, updateDoctorMindCare } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan P2: your patients using Calm mind who share with their doctors (moods, sleep and check scores, never notes): who may need a call, those not sharing yet and recent patients to suggest it to. */
export async function GET() {
  return meRoute((userId) => doctorMindCare(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Plan P2: `{ action: "start", patientUserId }` or `{ action: "call", patientUserId, outcome: "well" \| "support" \| "visit" \| "referred" \| "no_answer" \| "message", note? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) =>
      updateDoctorMindCare(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
