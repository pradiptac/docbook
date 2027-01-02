import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { takeRateLimitAsync, tellSuperAdmins } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Super Admin: send a test alert the way a real one goes out, and say how many were sent. 5 per hour. */
export async function POST() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const limit = await takeRateLimitAsync("site-test-alert", 5, 60 * 60_000);
  if (!limit.allowed)
    return Response.json({ code: "RATE_LIMITED", message: "Five tests an hour at most. Try again later." }, { status: 429 });
  try {
    const sent = await tellSuperAdmins(prisma, { title: "Test alert", detail: "This is a test. Nothing is wrong." });
    return Response.json(sent, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
