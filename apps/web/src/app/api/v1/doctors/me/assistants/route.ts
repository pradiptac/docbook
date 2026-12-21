import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { inviteDoctorAssistant, listDoctorAssistants } from "@docbook/business-logic";
import { inviteAssistantSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { siteUrl } from "@/lib/structured-data";

const noStore = { "cache-control": "private, no-store" };

/** The doctor's assistants and the invitations still waiting. */
export async function GET() {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  try {
    return Response.json(await listDoctorAssistants(prisma, authz.userId), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Invite a PA or assistant by email. The link is also returned once, to share by hand. */
export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR"]);
  if (authz instanceof Response) return authz;
  const parsed = inviteAssistantSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Check the invitation.", details: parsed.error.flatten() },
      { status: 400, headers: noStore },
    );
  }
  try {
    const result = await inviteDoctorAssistant(prisma, authz.userId, parsed.data, { appUrl: siteUrl() });
    return Response.json(result, { status: 201, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
