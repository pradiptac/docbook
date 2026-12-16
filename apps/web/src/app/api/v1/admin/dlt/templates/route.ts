import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listDltSmsTemplates,
  submitDltTemplate,
  upsertDltDraft,
} from "@docbook/business-logic";
import {
  submitDltTemplateSchema,
  upsertDltDraftSchema,
} from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const rows = await listDltSmsTemplates(prisma);
    return Response.json({ results: rows }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const body = await request.json().catch(() => null);
  const parsed = upsertDltDraftSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid DLT draft.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await upsertDltDraft(prisma, authed.userId, parsed.data);
    return Response.json(row, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const body = await request.json().catch(() => null);
  const parsed = submitDltTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid DLT submit.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await submitDltTemplate(prisma, authed.userId, parsed.data);
    return Response.json(row, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
