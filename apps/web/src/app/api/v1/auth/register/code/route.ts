import { connection } from "next/server";
import { z } from "zod";
import { requestSignUpCodes } from "@docbook/business-logic";
import { prisma } from "@docbook/database";
import { registerBodySchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";
import { authLimit } from "@/lib/auth-limit";

const bodySchema = z.object({ email: registerBodySchema.shape.email, phone: registerBodySchema.shape.phone });

/**
 * Before signing up: sends one code to the email and another to the mobile
 * number. `needed` says which ones POST /auth/register will ask for.
 */
export async function POST(request: Request) {
  await connection();
  const limited = await authLimit(request, "signup-code");
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message ?? "Enter your email.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  try {
    return Response.json(await requestSignUpCodes(prisma, parsed.data), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
