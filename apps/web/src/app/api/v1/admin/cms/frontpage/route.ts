import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getFrontpageCms,
  saveFrontpageDraft,
} from "@docbook/business-logic";
import { saveFrontpageDraftSchema } from "@docbook/validation";
import {
  jsonError,
  requireAuthedUser,
  requireSessionUser,
} from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const page = await getFrontpageCms(prisma);
    return Response.json(
      { page },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const body = await request.json().catch(() => null);
  const parsed = saveFrontpageDraftSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid frontpage draft.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }
  try {
    const page = await saveFrontpageDraft(
      prisma,
      parsed.data.draftData,
      authz.userId,
      {
        bodyHtml: parsed.data.bodyHtml,
        landingTemplateId: parsed.data.landingTemplateId,
        seoTitle: parsed.data.seoTitle,
        seoDescription: parsed.data.seoDescription,
        ogImageUrl: parsed.data.ogImageUrl,
      },
    );
    return Response.json(
      { page },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
