import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { ensureIndexNowKey, submitIndexNow } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";
import { siteUrl } from "@/lib/structured-data";
import sitemap from "@/app/sitemap";

/**
 * Sends every sitemap URL to IndexNow (Bing, Yandex, Seznam, Naver). Creates
 * the key on first use; engines confirm it at /indexnow-key.txt.
 */
export async function POST() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const base = siteUrl();
    const host = new URL(base).hostname;
    if (host === "localhost" || host.endsWith(".local") || /^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      return Response.json(
        { code: "NOT_PUBLIC", message: "IndexNow needs the live site address. Set NEXT_PUBLIC_APP_URL to the public domain." },
        { status: 400 },
      );
    }
    const key = await ensureIndexNowKey(prisma, authed.userId);
    const urls = (await sitemap()).map((e) => e.url);
    const result = await submitIndexNow({ host, key, keyLocation: `${base}/indexnow-key.txt`, urls });
    return Response.json(result, { status: result.ok ? 200 : 502, headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
