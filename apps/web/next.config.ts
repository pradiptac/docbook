import { execSync } from "node:child_process";
import type { NextConfig } from "next";

/**
 * Build number shown in the footer version (v<major>.<minor>.<build>).
 * Every deploy of new code gets a higher number: the deploy script passes
 * APP_BUILD (commit count on main); host builds read it from git; builds
 * without either fall back to the build time (YYMMDDHHmm, UTC).
 */
function git(cmd: string): string {
  try {
    return execSync(`git ${cmd}`, { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "";
  }
}
function resolveBuild(): { build: string; commit: string } {
  const commit = process.env.APP_COMMIT?.trim() || git("rev-parse --short HEAD");
  const fromEnv = process.env.APP_BUILD?.trim();
  if (fromEnv && /^\d+$/.test(fromEnv)) return { build: fromEnv, commit };
  const shallow = git("rev-parse --is-shallow-repository");
  const count = shallow === "false" ? git("rev-list --count HEAD") : "";
  if (/^\d+$/.test(count)) return { build: count, commit };
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(2, 12);
  return { build: stamp, commit };
}
const appBuild = resolveBuild();

/**
 * Baseline security headers for every response. The CSP only restricts
 * framing, <base> and plugins: a script/style policy would need nonces for
 * Next's inline scripts, the theme init script, Razorpay and Scalar.
 */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=(self), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  env: {
    NEXT_PUBLIC_APP_BUILD: appBuild.build,
    NEXT_PUBLIC_APP_COMMIT: appBuild.commit,
  },
  poweredByHeader: false,
  async headers() {
    // The booking widget (/embed/...) may be framed by the owner's own
    // sites: its frame-ancestors CSP is set per doctor or clinic in proxy.ts.
    const frameFree = securityHeaders.filter((h) => h.key !== "X-Frame-Options" && h.key !== "Content-Security-Policy");
    return [
      { source: "/:path((?!embed/).*)", headers: securityHeaders },
      { source: "/embed/:path*", headers: frameFree },
      // Health share links: never indexed, cached or leaked through Referer.
      {
        source: "/share/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      // Medical tourism invitations: the token is in the address fragment.
      {
        source: "/invite/trip",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  transpilePackages: [
    "@docbook/database",
    "@docbook/validation",
    "@docbook/shared-types",
    "@docbook/api-client",
    "@docbook/business-logic",
    "@docbook/queue",
    "better-auth",
  ],

  serverExternalPackages: [
    "@prisma/client",
    "@prisma/client-runtime-utils",
    "@prisma/adapter-pg",
    "pg",
    "bullmq",
    "ioredis",
  ],

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
