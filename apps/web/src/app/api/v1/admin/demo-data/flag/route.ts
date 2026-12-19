import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { setDemoFlag } from "@docbook/business-logic";
import { adminDemoFlagSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Mark or unmark doctors/clinics as demo (hidden from public discovery). */
export async function POST(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const parsed = adminDemoFlagSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid demo flag request.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: noStore },
    );
  }
  try {
    const result = await setDemoFlag(prisma, authz.userId, parsed.data);
    return Response.json(result, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
