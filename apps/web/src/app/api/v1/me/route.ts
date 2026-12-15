import { connection } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import { getMePayload } from "@docbook/business-logic";
import { auth } from "@/lib/auth";

export async function GET() {
  await connection();

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return Response.json(
      { code: "UNAUTHORIZED", message: "Authentication required." },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }

  const me = await getMePayload(prisma, session.user.id);
  if (!me) {
    return Response.json(
      { code: "USER_NOT_FOUND", message: "User record missing." },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  return Response.json(me, {
    headers: { "cache-control": "private, no-store" },
  });
}
