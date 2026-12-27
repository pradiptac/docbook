import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";
import {
  COLOR_THEME_COOKIE,
  COLOR_THEME_IDS,
  DEFAULT_COLOR_THEME,
  isColorThemeId,
  resolveColorTheme,
} from "@/lib/color-themes";

const headers = { "cache-control": "private, no-store" };

/** GET /api/v1/me/color-theme → { colorTheme, options }. Shared by web and mobile. */
export async function GET() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const row = await prisma.user.findUnique({
      where: { id: authed.userId },
      select: { preferredColorTheme: true },
    });
    return Response.json(
      {
        colorTheme: resolveColorTheme(row?.preferredColorTheme),
        saved: Boolean(row?.preferredColorTheme),
        options: COLOR_THEME_IDS,
      },
      { headers },
    );
  } catch (error) {
    return jsonError(error);
  }
}

/** PATCH { colorTheme } → { colorTheme }. Also sets the cookie for first paint. */
export async function PATCH(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  return save(request, authed.userId);
}

/** POST { colorTheme } → { colorTheme }. Same as PATCH, for clients that only POST. */
export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  return save(request, authed.userId);
}

async function save(request: Request, userId: string) {
  const body = (await request.json().catch(() => null)) as { colorTheme?: unknown } | null;
  const next = body?.colorTheme;
  if (!isColorThemeId(next)) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: `colorTheme must be one of: ${COLOR_THEME_IDS.join(", ")}.`,
      },
      { status: 400 },
    );
  }
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { preferredColorTheme: next === DEFAULT_COLOR_THEME ? null : next },
    });
    const res = Response.json({ colorTheme: next }, { headers });
    res.headers.append(
      "set-cookie",
      `${COLOR_THEME_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
    return res;
  } catch (error) {
    return jsonError(error);
  }
}
