import type { MetadataRoute } from "next";
import { loadPlatformBranding } from "@/lib/platform-branding";

/** Installable web app manifest, named after the configured platform. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const branding = await loadPlatformBranding();
  const name = branding.platformName?.trim() || "Docbook";
  return {
    name,
    short_name: name.length > 12 ? name.slice(0, 12) : name,
    description:
      branding.tagline?.trim() ||
      "Find approved doctors and clinics and book appointments.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F8F4ED",
    theme_color: "#FFFFFF",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
