import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getPatientAbha,
  linkPatientAbha,
  unlinkPatientAbha,
} from "@docbook/business-logic";
import { linkAbhaSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const abha = await getPatientAbha(prisma, authed.userId);
    return Response.json(abha, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = linkAbhaSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid ABHA payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const abha = await linkPatientAbha(prisma, authed.userId, parsed.data);
    return Response.json(abha, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const abha = await unlinkPatientAbha(prisma, authed.userId);
    return Response.json(abha, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
