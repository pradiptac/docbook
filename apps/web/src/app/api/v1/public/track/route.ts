import { connection } from "next/server";
import { z } from "zod";
import { prisma } from "@docbook/database";
import { getFirstPartyConfig, pruneSiteAnalytics, recordTrack } from "@docbook/business-logic";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { getSession } from "@/lib/session";

const Body = z.object({
  type: z.enum(["pageview", "event"]),
  path: z.string().min(1).max(500),
  name: z.string().max(40).optional(),
  props: z.record(z.string(), z.unknown()).optional(),
  referrer: z.string().max(1000).nullish(),
  utm: z.object({ source: z.string().nullish(), medium: z.string().nullish(), campaign: z.string().nullish() }).optional(),
  sessionId: z.string().max(60).nullish(),
  city: z.string().max(80).nullish(),
  locale: z.string().max(10).nullish(),
});

const noContent = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

/**
 * First-party page views and funnel steps from public pages
 * (navigator.sendBeacon). Always answers 204 so a tracker can never break
 * a page; bad input, bots and "Do Not Track" are dropped quietly.
 */
export async function POST(request: Request) {
  await connection();
  const config = await getFirstPartyConfig(prisma).catch(() => null);
  if (!config?.enabled) return noContent();
  if (config.respectDnt && (request.headers.get("dnt") === "1" || request.headers.get("sec-gpc") === "1")) return noContent();
  let parsed;
  try {
    parsed = Body.safeParse(JSON.parse(await request.text()));
  } catch {
    return noContent();
  }
  if (!parsed.success) return noContent();
  const session = await getSession().catch(() => null);
  const ownHost = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_APP_URL ?? "").hostname || request.headers.get("host");
    } catch {
      return request.headers.get("host");
    }
  })();
  await recordTrack(prisma, parsed.data, {
    ip: clientIpFromHeaders((n) => request.headers.get(n)),
    userAgent: request.headers.get("user-agent") ?? "",
    ownHost,
    secret: process.env.BETTER_AUTH_SECRET ?? "docbook",
    signedIn: Boolean(session?.user),
  }).catch(() => false);
  // Light housekeeping: now and then, drop rows past the retention window.
  if (Math.random() < 0.002) void pruneSiteAnalytics(prisma, config.retentionDays).catch(() => null);
  return noContent();
}
