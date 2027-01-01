import { connection } from "next/server";
import { requestPasswordReset, resetPasswordWithCode } from "@docbook/business-logic";
import { prisma } from "@docbook/database";
import { newPasswordSchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";
import { auth } from "@/lib/auth";
import { authLimit } from "@/lib/auth-limit";

const noStore = { "cache-control": "no-store" };

/** Forgotten password: sends a code to `login`, an email or a verified mobile number. */
export async function POST(request: Request) {
  await connection();
  const limited = await authLimit(request, "password-reset");
  if (limited) return limited;
  const body = (await request.json().catch(() => null)) as { login?: unknown } | null;
  try {
    return Response.json(await requestPasswordReset(prisma, body?.login), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Saves the new `password` with the `code`, and signs every device out. */
export async function PUT(request: Request) {
  await connection();
  const limited = await authLimit(request, "password-reset");
  if (limited) return limited;
  const body = (await request.json().catch(() => null)) as { login?: unknown; code?: unknown; password?: unknown } | null;
  const password = newPasswordSchema.safeParse(body?.password);
  if (!password.success) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: password.error.issues[0]?.message ?? "Choose a password." },
      { status: 400, headers: noStore },
    );
  }
  try {
    const result = await resetPasswordWithCode(prisma, body ?? {}, async (userId) => {
      const ctx = await auth.$context;
      const hash = await ctx.password.hash(password.data);
      const own = (await ctx.internalAdapter.findAccounts(userId)).find((a) => a.providerId === "credential");
      if (own) await ctx.internalAdapter.updatePassword(userId, hash);
      else await ctx.internalAdapter.createAccount({ userId, providerId: "credential", accountId: userId, password: hash });
      await prisma.session.deleteMany({ where: { userId } });
    });
    return Response.json(result, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
