import { connection } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@docbook/database";
import {
  SETTINGS_DEFS,
  isSettingsCategory,
  listSettingsByCategory,
  upsertSystemSetting,
  validateSettingValue,
} from "@docbook/business-logic";
import { adminSettingsPatchSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ category: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const { category } = await ctx.params;
  if (!isSettingsCategory(category)) {
    return Response.json(
      { code: "NOT_FOUND", message: "Unknown settings category." },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const fields = await listSettingsByCategory(prisma, category, [
      ...SETTINGS_DEFS[category],
    ]);
    return Response.json(
      { category, fields },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const { category } = await ctx.params;
  if (!isSettingsCategory(category)) {
    return Response.json(
      { code: "NOT_FOUND", message: "Unknown settings category." },
      { status: 404, headers: { "cache-control": "private, no-store" } },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = adminSettingsPatchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid settings payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const allowed = new Map<
    string,
    { key: string; envFallback?: string; isSecret?: boolean }
  >(SETTINGS_DEFS[category].map((d) => [d.key, d]));

  // Check every value first so a bad field saves nothing.
  for (const field of parsed.data.fields) {
    if (field.isSecret) continue;
    const problem = validateSettingValue(field.key, field.value);
    if (problem) {
      return Response.json(
        {
          code: "VALIDATION_ERROR",
          message: `${field.key}: ${problem}`,
          field: field.key,
        },
        { status: 400, headers: { "cache-control": "private, no-store" } },
      );
    }
  }

  try {
    for (const field of parsed.data.fields) {
      const def = allowed.get(field.key);
      if (!def) {
        return Response.json(
          {
            code: "VALIDATION_ERROR",
            message: `Unknown key for ${category}: ${field.key}`,
          },
          { status: 400, headers: { "cache-control": "private, no-store" } },
        );
      }
      const isSecret = Boolean(field.isSecret ?? def.isSecret);
      await upsertSystemSetting(prisma, {
        category,
        key: field.key,
        value: isSecret ? null : (field.value ?? null),
        secretValue: isSecret ? field.secretValue : undefined,
        clearSecret: isSecret ? Boolean(field.clearSecret) : false,
        isSecret,
        actorId: authz.userId,
      });
    }

    // upsertSystemSetting already dropped the setting in every process (Redis
    // pub/sub). Pages read settings per request; this also refreshes any
    // cached render of this process (feature switches live in every category).
    revalidatePath("/", "layout");

    const fields = await listSettingsByCategory(prisma, category, [
      ...SETTINGS_DEFS[category],
    ]);
    return Response.json(
      { category, fields },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
