import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createInstantConsult, listPatientConsults } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { meRoute, readJson } from "@/lib/me-route";

const noStore = { "cache-control": "private, no-store" };

/** The signed-in patient's instant consults, newest first. */
export async function GET() {
  return meRoute(async (userId) => ({ results: await listPatientConsults(prisma, userId) }));
}

/**
 * Start an instant consult for a concern or speciality. Returns the consult
 * and a checkout (pay it at /pay/{paymentId}); a free price queues at once.
 * One open consult per patient: 409 CONSULT_ALREADY_OPEN with `consultId`.
 */
export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  try {
    const raw = await readJson(request);
    const data = await createInstantConsult(prisma, authz.userId, raw);
    return Response.json(data, { status: 201, headers: noStore });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ code: "VALIDATION_ERROR", message: "Invalid JSON." }, { status: 400, headers: noStore });
    }
    const openId = (error as { consultId?: string | null }).consultId;
    if (openId) {
      return Response.json(
        { code: "CONSULT_ALREADY_OPEN", message: "You already have an open consult.", consultId: openId, details: { consultId: openId } },
        { status: 409, headers: noStore },
      );
    }
    return jsonError(error);
  }
}
