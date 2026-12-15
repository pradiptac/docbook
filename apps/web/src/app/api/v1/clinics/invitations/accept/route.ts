import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { acceptClinicInvitation } from "@docbook/business-logic";
import { acceptStaffInviteSchema } from "@docbook/validation";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = acceptStaffInviteSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid invite token.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const result = await acceptClinicInvitation(
      prisma,
      authz.userId,
      authz.me.user.email,
      parsed.data.token,
    );
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
