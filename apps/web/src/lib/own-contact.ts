import { jsonError, requireSessionUser } from "@/lib/api-auth";

/**
 * Runs a change to the signed-in person's own email or mobile number. An admin
 * looking at the account ("Log in as") must not change how its owner signs in.
 */
export async function ownContactChange(run: (userId: string) => Promise<object>): Promise<Response> {
  try {
    const authed = await requireSessionUser();
    if (authed instanceof Response) return authed;
    if (authed.impersonated) {
      return Response.json(
        { code: "NOT_WHILE_IMPERSONATING", message: "Only the account owner can change their email or mobile number." },
        { status: 403, headers: { "cache-control": "private, no-store" } },
      );
    }
    return Response.json(await run(authed.userId), { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
