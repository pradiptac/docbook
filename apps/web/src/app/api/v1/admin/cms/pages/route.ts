import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createCmsPage,
  listCmsPages,
  type CmsPageCategory,
} from "@docbook/business-logic";
import { createCmsPageSchema } from "@docbook/validation";
import {
  jsonError,
  requireAuthedUser,
  requireSessionUser,
} from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const url = new URL(request.url);
    const categoryRaw = url.searchParams.get("category");
    const category =
      categoryRaw === "home" ||
      categoryRaw === "general" ||
      categoryRaw === "landing"
        ? (categoryRaw as CmsPageCategory)
        : undefined;
    const pages = await listCmsPages(prisma, category);
    return Response.json(
      { pages },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const body = await request.json().catch(() => null);
  const parsed = createCmsPageSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid CMS page.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const page = await createCmsPage(prisma, parsed.data, authz.userId);
    return Response.json(
      { page },
      {
        status: 201,
        headers: { "cache-control": "private, no-store" },
      },
    );
  } catch (error) {
    return jsonError(error);
  }
}
