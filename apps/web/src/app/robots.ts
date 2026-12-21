import type { MetadataRoute } from "next";
import { connection } from "next/server";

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
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/search", "/doctor/", "/clinic/"],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/patient",
          "/patient/",
          "/login",
          "/register",
          "/register/",
          "/book/",
          "/pay/",
          "/video/",
          "/lobby/",
          "/embed/",
          "/cms-builder/",
          "/cms-preview/",
          "/notifications",
          "/lab-tests/cart",
          "/forbidden",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
