import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { confirmVisitByPatient } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { NO_STORE, visitFromRequest } from "../shared";

/** Patient taps "I'll be there" from the day-before reminder (no login; the signed token is the credential). */
export async function POST(request: Request) {
  await connection();
  const body = await request.json().catch(() => ({}));
  const id = await visitFromRequest(request, body);
  if (id instanceof Response) return id;
  try {
    const res = await confirmVisitByPatient(prisma, id);
    return Response.json({ confirmedAt: res.confirmedAt.toISOString(), already: res.already }, { headers: NO_STORE });
  } catch (e) {
    return jsonError(e);
  }
}
