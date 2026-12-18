import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  isSettingsCategory,
  testSettingsCategory,
} from "@docbook/business-logic";
import { adminSettingsTestSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ category: string }> };

export async function POST(request: Request, ctx: Ctx) {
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

  const body = await request.json().catch(() => ({}));
  const parsed = adminSettingsTestSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid test payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const result = await testSettingsCategory(prisma, category, parsed.data);
    return Response.json(result, {
      status: result.ok ? 200 : 422,
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
