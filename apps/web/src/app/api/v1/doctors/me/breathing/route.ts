import { prisma } from "@docbook/database";
import {
  doctorBreatheCare,
  updateDoctorBreatheCare,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan O2: your patients with a breathing plan (asthma, COPD): who may need a call, recent patients you can make a plan with, and the form lists. */
export async function GET() {
  return meRoute((userId) => doctorBreatheCare(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** Plan O2: `{ action: "start", patientUserId, condition, reliever, inhalers, preventer?, preventerDose?, bestPeakFlow?, triggers?, amberNote?, redNote?, doctorPhone? }`, `{ action: "review", patientUserId, ...fields to change }` or `{ action: "call", patientUserId, outcome: "well" | "advice" | "visit" | "no_answer" | "message", note? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) =>
      updateDoctorBreatheCare(prisma, userId, await readJson(request)),
    { roles: ["DOCTOR"] },
  );
}
