import { connection } from "next/server";
import { z } from "zod";
import { prisma } from "@docbook/database";
import { cancelVisitByPatientLink, PATIENT_CANCEL_REASONS } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { NO_STORE, visitFromRequest } from "../shared";

const Body = z.object({
  token: z.string().min(1).max(120),
  reason: z.enum(Object.keys(PATIENT_CANCEL_REASONS) as [keyof typeof PATIENT_CANCEL_REASONS, ...(keyof typeof PATIENT_CANCEL_REASONS)[]]),
  note: z.string().max(200).optional(),
});

/**
 * Patient cancels from the reminder link. Runs the normal patient cancel:
 * the visit's change policy and refund, the doctor's notice and the waitlist offer.
 */
export async function POST(request: Request) {
  await connection();
  const body = await request.json().catch(() => ({}));
  const id = await visitFromRequest(request, body);
  if (id instanceof Response) return id;
  const parsed = Body.safeParse(body);
  if (!parsed.success) {
    return Response.json({ code: "VALIDATION_ERROR", message: "Pick a reason." }, { status: 400, headers: NO_STORE });
  }
  try {
    const res = await cancelVisitByPatientLink(prisma, id, { reason: parsed.data.reason, note: parsed.data.note });
    return Response.json(res, { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}
