import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  joinWaitlist,
  listMyWaitlist,
  toWaitlistDto,
} from "@docbook/business-logic";
import { joinWaitlistSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const rows = await listMyWaitlist(prisma, authed.userId);
    return Response.json(
      { results: rows.map(toWaitlistDto) },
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
  const parsed = joinWaitlistSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid waitlist payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await joinWaitlist(prisma, authed.userId, parsed.data);
    return Response.json(
      {
        id: row.id,
        preferredDate: row.preferredDate.toISOString().slice(0, 10),
        notifiedAt: null,
      },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
