import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createFamilyMember,
  listFamilyMembers,
  toFamilyMemberDto,
} from "@docbook/business-logic";
import { createFamilyMemberSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  try {
    const rows = await listFamilyMembers(prisma, authed.userId);
    return Response.json(rows.map(toFamilyMemberDto), {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = createFamilyMemberSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid family member payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const row = await createFamilyMember(prisma, authed.userId, parsed.data);
    return Response.json(toFamilyMemberDto(row), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
