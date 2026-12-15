import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createSpeciality,
  listSpecialities,
} from "@docbook/business-logic";
import { adminSpecialityCreateSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const specialities = await listSpecialities(prisma);
    return Response.json({ specialities }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = adminSpecialityCreateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid speciality payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const speciality = await createSpeciality(
      prisma,
      parsed.data,
      authz.userId,
    );
    return Response.json(
      { speciality },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
