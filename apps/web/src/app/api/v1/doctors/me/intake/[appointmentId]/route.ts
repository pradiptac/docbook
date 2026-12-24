import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { saveVisitIntake } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import {
  logAssistantAction,
  requireActingDoctorApi,
} from "@/lib/acting-doctor";
import { readJson } from "@/lib/me-route";

type Ctx = { params: Promise<{ appointmentId: string }> };

/**
 * Record the reason for the visit and vitals before the doctor sees the
 * patient. Only these two fields: diagnosis and the prescription stay the
 * doctor's.
 */
export async function PUT(request: Request, context: Ctx) {
  await connection();
  const auth = await requireActingDoctorApi("intake");
  if (auth instanceof Response) return auth;
  const { appointmentId } = await context.params;
  try {
    const b = await readJson(request);
    const saved = await saveVisitIntake(
      prisma,
      {
        doctorProfileId: auth.acting.doctorProfileId,
        actorUserId: auth.actorUserId,
        appointmentId,
      },
      {
        chiefComplaint:
          typeof b.chiefComplaint === "string" ? b.chiefComplaint : undefined,
        vitals:
          b.vitals && typeof b.vitals === "object"
            ? (b.vitals as Record<string, unknown>)
            : null,
      },
    );
    await logAssistantAction(auth.actorUserId, auth.acting, "intake.save", {
      type: "appointment",
      id: appointmentId,
    });
    return Response.json(saved, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
