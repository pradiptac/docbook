import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { acceptDoctorAssistantInvitation } from "@docbook/business-logic";
import { acceptAssistantInviteSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

/** The invited person, signed in with the invited email, accepts. */
export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const parsed = acceptAssistantInviteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ code: "VALIDATION_ERROR", message: "Invalid invitation link." }, { status: 400 });
  }
  try {
    const result = await acceptDoctorAssistantInvitation(prisma, authz.userId, authz.me.user.email, parsed.data.token);
    return Response.json(result, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
