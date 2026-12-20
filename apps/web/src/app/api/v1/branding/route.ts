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
          // Revalidate every time: a branding change in admin shows at once.
          "cache-control": "no-cache",
        },
      },
    );
  } catch (error) {
    return jsonError(error);
  }
}
