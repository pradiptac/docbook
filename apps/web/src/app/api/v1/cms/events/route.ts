import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { recordCmsEvents } from "@docbook/business-logic";

/** Public beacon: section views and clicks from page-builder pages (counts only). */
export async function POST(request: Request) {
  await connection();
  const text = await request.text().catch(() => "");
  if (!text || text.length > 8_000) return new Response(null, { status: 204 });
  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return new Response(null, { status: 204 });
  }
  try {
    await recordCmsEvents(prisma, { slug: String(body?.slug ?? ""), variant: body?.variant, events: body?.events });
  } catch {
    // Analytics never breaks the page.
  }
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
