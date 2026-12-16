import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getVisitNoteForUser,
  upsertVisitNote,
} from "@docbook/business-logic";
import { visitNoteSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser, requirePrincipalScope } from "@/lib/api-auth";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  await connection();
  const authz = await requireAuthedUser();
  if (authz instanceof Response) return authz;
  const scopeErr = requirePrincipalScope(authz, "appointments:read");
  if (scopeErr) return scopeErr;
  const { id } = await params;

  try {
    const note = await getVisitNoteForUser(prisma, authz.userId, id);
    return Response.json(
      { note },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request, { params }: Params) {
  await connection();
  const authz = await requireAuthedUser(["DOCTOR", "CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const scopeErr = requirePrincipalScope(authz, "appointments:write");
  if (scopeErr) return scopeErr;
  const { id } = await params;

  const body = await request.json().catch(() => null);
  const parsed = visitNoteSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid visit note.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const note = await upsertVisitNote(prisma, authz.userId, id, parsed.data);
    return Response.json(
      { note },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
