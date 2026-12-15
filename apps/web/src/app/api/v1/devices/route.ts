import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  registerUserDevice,
  unregisterUserDevice,
} from "@docbook/business-logic";
import { registerDeviceSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = registerDeviceSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid device payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const row = await registerUserDevice(prisma, authed.userId, parsed.data);
    return Response.json(
      {
        id: row.id,
        platform: row.platform,
        token: row.token,
      },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const token =
    typeof body?.token === "string" ? body.token.trim() : undefined;
  if (!token) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "token is required." },
      { status: 400 },
    );
  }

  try {
    await unregisterUserDevice(prisma, authed.userId, token);
    return new Response(null, { status: 204 });
  } catch (error) {
    return jsonError(error);
  }
}
