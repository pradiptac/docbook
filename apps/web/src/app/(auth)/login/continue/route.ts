import { connection } from "next/server";
import { getCurrentUserContext } from "@/lib/session";
import { homePathForRoles } from "@/lib/role-home";

/** OAuth landing (Google `callbackURL`): sends the user to their role home. */
export async function GET() {
  await connection();
  const ctx = await getCurrentUserContext();
  const target = ctx ? homePathForRoles(ctx.roles) : "/login";
  return new Response(null, {
    status: 303,
    headers: { location: target, "cache-control": "private, no-store" },
  });
}
