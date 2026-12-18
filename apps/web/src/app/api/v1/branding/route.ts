import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getPlatformBranding } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

/** Public platform branding (name + asset URLs) for client chrome. */
export async function GET() {
  await connection();
  try {
    const branding = await getPlatformBranding(prisma);
    return Response.json(
      {
        platformName: branding.platformName,
        tagline: branding.tagline,
        logoUrl: branding.logoUrl,
        logoDarkUrl: branding.logoDarkUrl,
        faviconUrl: branding.faviconUrl,
        ogImageUrl: branding.ogImageUrl,
      },
      {
        headers: {
          "cache-control": "public, max-age=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    return jsonError(error);
  }
}
