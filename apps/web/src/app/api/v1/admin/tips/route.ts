import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { adminCreateTip, adminTipLibrary } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Plan I1: the tip and quiz library with how often each was shown, marked helpful and answered. */
export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    return Response.json(await adminTipLibrary(prisma), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Add a tip or quiz: `{ kind, title, body, titleHi?, bodyHi?, answer?, topic, audience[], months[], active? }` */
export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<
      string,
      unknown
    >;
    return Response.json(await adminCreateTip(prisma, authz.userId, body), {
      status: 201,
      headers: noStore,
    });
  } catch (error) {
    return jsonError(error);
  }
}
