import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { publishCmsPage } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { revalidatePath } from "next/cache";

export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await context.params;
  try {
    const page = await publishCmsPage(prisma, slug, authz.userId);
    if (page.category === "home" || slug === "frontpage") {
      revalidatePath("/");
    } else {
      revalidatePath(`/pages/${slug}`);
    }
    revalidatePath("/sitemap.xml");
    return Response.json(
      { page },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
