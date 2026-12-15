import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  linkCareContext,
  listCareContexts,
  listLinkableAppointments,
  toCareContextDto,
} from "@docbook/business-logic";
import { linkCareContextSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const linkable =
    new URL(request.url).searchParams.get("linkable") === "1";
  try {
    if (linkable) {
      const rows = await listLinkableAppointments(prisma, authed.userId);
      return Response.json(
        {
          results: rows.map((a) => ({
            id: a.id,
            startsAt: a.startsAt.toISOString(),
            doctor: a.doctor,
            clinic: a.clinicBranch?.clinic ?? null,
            hasPrescription: Boolean(a.prescription),
          })),
        },
        { headers: { "cache-control": "private, no-store" } },
      );
    }
    const rows = await listCareContexts(prisma, authed.userId);
    return Response.json(
      { results: rows.map(toCareContextDto) },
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
  const parsed = linkCareContextSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid care-context payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }
  try {
    const row = await linkCareContext(prisma, authed.userId, parsed.data);
    return Response.json(toCareContextDto(row), {
      status: 201,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
