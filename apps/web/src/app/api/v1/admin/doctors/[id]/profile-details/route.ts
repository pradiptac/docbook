import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { adminUpdateDoctorProfileExtras, getDoctorProfileExtras } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };
const noStore = { "cache-control": "private, no-store" };

/** A doctor's public profile details (education, experience, memberships, awards, FAQs). */
export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  try {
    return Response.json(await getDoctorProfileExtras(prisma, id), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Replace a doctor's profile details on their behalf (audited). */
export async function PUT(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await ctx.params;
  try {
    const body = await request.json().catch(() => null);
    return Response.json(await adminUpdateDoctorProfileExtras(prisma, id, body, authz.userId), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
