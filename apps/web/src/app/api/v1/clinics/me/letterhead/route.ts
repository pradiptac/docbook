import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getClinicLetterhead,
  saveClinicLetterhead,
} from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

const NO_STORE = { "cache-control": "private, no-store" };

/** Text printed on prescriptions written at the clinic. */
export async function GET() {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER"]);
  if (authz instanceof Response) return authz;
  try {
    return Response.json(
      { letterhead: await getClinicLetterhead(prisma, authz.userId) },
      { headers: NO_STORE },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER"]);
  if (authz instanceof Response) return authz;
  const body = (await request.json().catch(() => null)) as {
    tagline?: unknown;
    footer?: unknown;
  } | null;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  try {
    const letterhead = await saveClinicLetterhead(prisma, authz.userId, {
      tagline: str(body?.tagline),
      footer: str(body?.footer),
    });
    return Response.json({ letterhead }, { headers: NO_STORE });
  } catch (error) {
    return jsonError(error);
  }
}
