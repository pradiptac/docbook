import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createHold } from "@docbook/business-logic";
import { assistantCreateHoldSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/**
 * Explicit assistant → hold (D-052). Requires authenticated patient.
 */
export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["PATIENT", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = assistantCreateHoldSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid assistant hold payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const hold = await createHold(prisma, authz.userId, parsed.data);
    return Response.json(
      { hold, bookUrl: `/book/${parsed.data.doctorSlug}` },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}