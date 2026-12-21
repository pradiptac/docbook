import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { buildAdminDigest, sendAdminDigestTo } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** This week's admin digest (numbers, alerts and the email text) for preview. */
export async function GET() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const digest = await buildAdminDigest(prisma);
    return Response.json(digest, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}

/** "Send now to me": emails the current digest to the signed-in Super Admin only. */
export async function POST() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const to = authed.me.user.email?.trim();
  if (!to) {
    return Response.json(
      { code: "NO_EMAIL", message: "Your account has no email address." },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const res = await sendAdminDigestTo(prisma, to);
    return Response.json({ ...res, to }, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    if (error instanceof Error && !("status" in error)) {
      return Response.json(
        { code: "EMAIL_FAILED", message: "The email provider did not accept the message." },
        { status: 502, headers: { "cache-control": "private, no-store" } },
      );
    }
    return jsonError(error);
  }
}
