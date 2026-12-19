import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createBuilderPage, listCmsPages } from "@docbook/business-logic";
import { jsonError, requireAuthedUser, requireSessionUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Pages the builder can open. */
export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const pages = await listCmsPages(prisma);
    return Response.json({ pages }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Create a page from a starter template. */
export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const slug = typeof body?.slug === "string" ? body.slug : "";
  const title = typeof body?.title === "string" ? body.title : "";
  const category = body?.category === "general" ? "general" : "landing";
  const templateId = typeof body?.templateId === "string" ? body.templateId : "blank";
  if (!slug || !title.trim()) {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "Give the page a title and an address." },
      { status: 400, headers: noStore },
    );
  }
  try {
    const state = await createBuilderPage(prisma, { slug, title, category, templateId, actorId: authz.userId });
    return Response.json(state, { status: 201, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
