import type { MetadataRoute } from "next";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000"
  );
}

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/search", "/doctor/", "/clinic/", "/book/"],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/patient",
          "/patient/",
          "/login",
          "/register",
          "/register/",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
