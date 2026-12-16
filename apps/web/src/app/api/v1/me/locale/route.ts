import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { updatePreferredLocale } from "@docbook/business-logic";
import { updatePreferredLocaleSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";
import { LOCALE_COOKIE } from "@docbook/i18n";

export async function PATCH(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = updatePreferredLocaleSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid locale.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const me = await updatePreferredLocale(
      prisma,
      authed.userId,
      parsed.data.locale,
    );
    const res = Response.json(me, {
      headers: { "cache-control": "private, no-store" },
    });
    // Also set cookie so SSR guests/signed-in share the same preference.
    res.headers.append(
      "set-cookie",
      `${LOCALE_COOKIE}=${parsed.data.locale}; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
    return res;
  } catch (error) {
    return jsonError(error);
  }
}
