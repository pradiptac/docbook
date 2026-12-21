import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getSeoHealth } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { loadSeoConfig } from "@/lib/seo-config";

/** SEO, AEO and GEO checklist for Admin → Settings → SEO. */
export async function GET() {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const [seo, branding] = await Promise.all([loadSeoConfig(), loadPlatformBranding()]);
    const checks = await getSeoHealth(prisma, seo, { tagline: branding.tagline, ogImageUrl: branding.ogImageUrl });
    return Response.json(
      { score: Math.round((checks.filter((c) => c.ok).length / checks.length) * 100), checks },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
