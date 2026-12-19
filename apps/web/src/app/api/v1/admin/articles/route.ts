import { prisma } from "@docbook/database";
import { createEditorArticle, listArticlesForEditor, type ArticleStatus } from "@docbook/business-logic";
import { HEALTH_ARTICLE_STATUSES } from "@docbook/validation";
import { meRoute, readJson } from "@/lib/me-route";

/** Super Admin: all health articles by `status`, with title search `q`. */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const raw = sp.get("status") ?? "";
  const status = (HEALTH_ARTICLE_STATUSES as readonly string[]).includes(raw) ? (raw as ArticleStatus) : undefined;
  return meRoute(() => listArticlesForEditor(prisma, { status, q: sp.get("q") ?? undefined }), { roles: ["SUPER_ADMIN"] });
}

/** Super Admin: write an editorial article (draft). */
export async function POST(request: Request) {
  return meRoute(async (userId) => createEditorArticle(prisma, userId, await readJson(request)), { roles: ["SUPER_ADMIN"], status: 201 });
}
