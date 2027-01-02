import { connection } from "next/server";
import { z } from "zod";
import { prisma } from "@docbook/database";
import { setErrorStatus } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const Body = z.object({ status: z.enum(["OPEN", "FIXED", "IGNORED"]) });

/** Super Admin: mark an error fixed (it opens again if it comes back), ignored (no alerts) or open. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ code: "VALIDATION_ERROR", message: "Pick open, fixed or ignored." }, { status: 400 });
  try {
    const { id } = await context.params;
    if (!(await setErrorStatus(prisma, authed.userId, id, body.data.status))) {
      return Response.json({ code: "NOT_FOUND", message: "This error is no longer in the list." }, { status: 404 });
    }
    return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
