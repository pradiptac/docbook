import { prisma } from "@docbook/database";
import {
  doctorSugarCare,
  updateDoctorSugarCare,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan Q2: your patients using Steady sugar: lows, very high readings, readings out of range and quiet patients first, with targets, HbA1c and recent patients to start it for. */
export async function GET() {
  return meRoute((userId) => doctorSugarCare(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Plan Q2: `{ action: "start", patientUserId, conditions: ("diabetes" \| "bp")[], lowRisk?, targets? }`, `{ action: "targets", patientUserId, targets: { fastingLow?, fastingHigh?, afterMealHigh?, sysHigh?, diaHigh? } }` or `{ action: "call", patientUserId, outcome: "well" \| "advice" \| "medicine" \| "visit" \| "no_answer" \| "message", note? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) =>
      updateDoctorSugarCare(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
