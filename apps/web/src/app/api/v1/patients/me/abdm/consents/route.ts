import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createConsent,
  listConsents,
  toConsentDto,
} from "@docbook/business-logic";
import { createConsentSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const rows = await listConsents(prisma, authed.userId);
    return Response.json(
      { results: rows.map(toConsentDto) },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const body = await request.json().catch(() => null);
  const parsed = createConsentSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid consent payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await createConsent(prisma, authed.userId, parsed.data);
    return Response.json(toConsentDto(row), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
