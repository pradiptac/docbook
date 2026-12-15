import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listNotificationTemplates,
  upsertNotificationTemplate,
} from "@docbook/business-logic";
import { upsertNotificationTemplateSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const rows = await listNotificationTemplates(prisma);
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
  const parsed = upsertNotificationTemplateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid template payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await upsertNotificationTemplate(
      prisma,
      authed.userId,
      parsed.data,
    );
    return Response.json(row, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
