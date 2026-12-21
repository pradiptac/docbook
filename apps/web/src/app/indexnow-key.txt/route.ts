import { connection } from "next/server";
import { loadSeoConfig } from "@/lib/seo-config";

/** IndexNow key file: engines fetch it to confirm we own the host. */
export async function GET() {
  await connection();
  const { indexNowKey } = await loadSeoConfig();
  if (!indexNowKey) return new Response("Not found", { status: 404 });
  return new Response(indexNowKey, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
