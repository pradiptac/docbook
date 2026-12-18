import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getCmsPageBySlug,
  saveCmsPageDraft,
} from "@docbook/business-logic";
import { saveCmsPageDraftSchema } from "@docbook/validation";
import {
  jsonError,
  requireAuthedUser,
  requireSessionUser,
} from "@/lib/api-auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await context.params;
  try {
    const page = await getCmsPageBySlug(prisma, slug);
    if (!page) {
      return Response.json(
        { code: "NOT_FOUND", message: "CMS page not found." },
        { status: 404, headers: { "cache-control": "private, no-store" } },
      );
    }
    return Response.json(
      { page },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = saveCmsPageDraftSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid CMS page draft.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const page = await saveCmsPageDraft(prisma, slug, parsed.data, authz.userId);
    return Response.json(
      { page },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
