import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listCareVitals, recordCareVitals } from "@docbook/business-logic";
import { careVitalsSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ key: string }> };
const noStore = { "cache-control": "private, no-store" };

/** Blood pressure, pulse and weight readings for one patient, by sitting. For the doctor or their assistant (with the patients permission). */
export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const { key } = await context.params;
  try {
    const items = await listCareVitals(prisma, authz.userId, "doctor", decodeURIComponent(key));
    return Response.json({ items }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Record a reading with its date and time. It goes on the patient's own record. */
export async function POST(request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const { key } = await context.params;
  const parsed = careVitalsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message ?? "Check the readings.";
    return Response.json(
      { code: "VALIDATION_ERROR", message: first, details: parsed.error.flatten() },
      { status: 400, headers: noStore },
    );
  }
  try {
    const set = await recordCareVitals(prisma, authz.userId, "doctor", { patientKey: decodeURIComponent(key), ...parsed.data });
    return Response.json(set, { status: 201, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
