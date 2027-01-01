import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { aiCrawlerRules } from "@docbook/business-logic";
import { loadSeoConfig } from "@/lib/seo-config";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

/**
 * Rendered per request so NEXT_PUBLIC_APP_URL is read at runtime. Prerendered
 * at build, the Sitemap line fell back to localhost when the build had no env.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const base = siteUrl();
  const seo = await loadSeoConfig();
  if (seo.noindexSite) {
    return { rules: [{ userAgent: "*", disallow: ["/"] }] };
  }
  const privatePaths = [

          "/admin",
          "/admin/",
          "/api/",
          "/patient",
          "/patient/",
          "/coordinator",
          "/coordinator/",
          "/partner",
          "/partner/",
          "/invite/",
          "/login",
          "/forgot-password",
          "/register",
          "/register/",
          "/book/",
          "/pay/",
          "/video/",
          "/lobby/",
          "/embed/",
          "/share/",
          "/cms-builder/",
          "/cms-preview/",
          "/notifications",
          "/lab-tests/cart",
          "/forbidden",
    ...seo.extraDisallow,
  ];
  return {
    rules: [
      { userAgent: "*", allow: ["/", "/search", "/doctor/", "/clinic/", "/llms.txt"], disallow: privatePaths },
      ...aiCrawlerRules(seo.aiCrawlers, privatePaths),
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
