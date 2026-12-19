import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createHealthConcern, listAdminHealthConcerns } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Problems and body areas (with keywords and speciality) for the admin list. */
export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    return Response.json({ items: await listAdminHealthConcerns(prisma) }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Add a problem or body area mapped to a speciality. */
export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const body = await request.json().catch(() => null);
    const item = await createHealthConcern(prisma, body, authz.userId);
    return Response.json({ item }, { status: 201, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
