import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { recordProfileView } from "@docbook/business-logic";

/** Public page-view beacon for doctor and clinic pages (counts only, no personal data). */
export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as { kind?: unknown; slug?: unknown } | null;
  const kind = body?.kind === "doctor" || body?.kind === "clinic" ? body.kind : null;
  const slug = typeof body?.slug === "string" && /^[a-z0-9-]{2,80}$/.test(body.slug) ? body.slug : null;
  const ua = request.headers.get("user-agent") ?? "";
  if (!kind || !slug || /bot|crawl|spider|preview|headless/i.test(ua)) {
    return new Response(null, { status: 204 });
  }
  await recordProfileView(prisma, kind, slug).catch(() => null);
  return new Response(null, { status: 204 });
}
