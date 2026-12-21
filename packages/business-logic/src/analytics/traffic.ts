import { createHash } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { getSystemSetting } from "../settings/service";

// ── Settings ────────────────────────────────────────────────────────────

export type FirstPartyConfig = {
  /** Count page views and funnel steps on public pages (no cookies). */
  enabled: boolean;
  /** Skip visitors whose browser sends "Do Not Track". */
  respectDnt: boolean;
  /** Raw rows older than this are deleted. */
  retentionDays: number;
};

export async function getFirstPartyConfig(db: PrismaClient): Promise<FirstPartyConfig> {
  const [on, dnt, keep] = await Promise.all([
    getSystemSetting(db, "analytics.first_party"),
    getSystemSetting(db, "analytics.respect_dnt"),
    getSystemSetting(db, "analytics.retention_days"),
  ]);
  const days = Number(keep.value);
  return {
    enabled: on.value !== "false",
    respectDnt: dnt.value !== "false",
    retentionDays: Number.isInteger(days) && days >= 30 ? days : 395,
  };
}

// ── Parsing ─────────────────────────────────────────────────────────────

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch|go-http/i;

export type ParsedAgent = { bot: boolean; device: "mobile" | "tablet" | "desktop"; browser: string | null; os: string | null };

/** A small, dependency-free user-agent read: enough for device, browser and OS share. */
export function parseUserAgent(ua: string | null | undefined): ParsedAgent {
  const s = ua ?? "";
  const bot = !s || BOT.test(s);
  const tablet = /ipad|tablet|(android(?!.*mobile))/i.test(s);
  const mobile = !tablet && /mobi|iphone|ipod|android/i.test(s);
  const browser = /edg\//i.test(s)
    ? "Edge"
    : /opr\/|opera/i.test(s)
      ? "Opera"
      : /samsungbrowser/i.test(s)
        ? "Samsung Internet"
        : /firefox|fxios/i.test(s)
          ? "Firefox"
          : /chrome|crios/i.test(s)
            ? "Chrome"
            : /safari/i.test(s)
              ? "Safari"
              : null;
  const os = /android/i.test(s)
    ? "Android"
    : /iphone|ipad|ipod/i.test(s)
      ? "iOS"
      : /windows/i.test(s)
        ? "Windows"
        : /mac os x|macintosh/i.test(s)
          ? "macOS"
          : /linux/i.test(s)
            ? "Linux"
            : null;
  return { bot, device: tablet ? "tablet" : mobile ? "mobile" : "desktop", browser, os };
}

/** The visit's calendar day in India, as a Date at UTC midnight (for @db.Date). */
export function istDay(at = new Date()): Date {
  const ist = new Date(at.getTime() + 330 * 60_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
}

/** Salted, daily-rotating visitor id: counts a visitor once a day without storing who they are. */
export function visitorHash(ip: string, ua: string, day: Date, secret: string): string {
  return createHash("sha256").update(`${secret}|${day.toISOString().slice(0, 10)}|${ip}|${ua}`).digest("base64url").slice(0, 22);
}

/** Host of an outside referrer; null for our own pages and empty referrers. */
export function referrerHost(referrer: string | null | undefined, ownHost: string | null): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
    if (!host || (ownHost && host === ownHost.replace(/^www\./, "").toLowerCase())) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

const clip = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

/** Strips query strings and caps length so a path never carries personal data. */
export function cleanPath(path: string): string {
  const p = path.split("?")[0]!.split("#")[0]!.slice(0, 300);
  return p.startsWith("/") ? p : `/${p}`;
}

// ── Recording ───────────────────────────────────────────────────────────

export const SITE_EVENTS = [
  "search",
  "doctor_view",
  "clinic_view",
  "book_start",
  "book_done",
  "location_shared",
  "question_asked",
  "app_link",
  "check_start",
  "check_result",
] as const;
export type SiteEventName = (typeof SITE_EVENTS)[number];

export type TrackInput = {
  type: "pageview" | "event";
  path: string;
  name?: string;
  props?: Record<string, unknown>;
  referrer?: string | null;
  utm?: { source?: string | null; medium?: string | null; campaign?: string | null };
  sessionId?: string | null;
  city?: string | null;
  locale?: string | null;
};

export type TrackContext = { ip: string; userAgent: string; ownHost: string | null; secret: string; signedIn: boolean; now?: Date };

/** Small, flat props only: strings, numbers and booleans, a few keys. */
function cleanProps(props: Record<string, unknown> | undefined): Record<string, string | number | boolean> | undefined {
  if (!props) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props).slice(0, 8)) {
    if (!/^[a-z][a-zA-Z0-9_]{0,30}$/.test(k)) continue;
    if (typeof v === "string") out[k] = v.slice(0, 120);
    else if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "boolean") out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Stores one page view or event. Returns false when it was skipped (a bot, an unknown event). */
export async function recordTrack(db: PrismaClient, input: TrackInput, ctx: TrackContext): Promise<boolean> {
  const agent = parseUserAgent(ctx.userAgent);
  if (agent.bot) return false;
  const day = istDay(ctx.now);
  const hash = visitorHash(ctx.ip, ctx.userAgent, day, ctx.secret);
  const path = cleanPath(input.path);
  const sessionId = clip(input.sessionId, 40);
  if (input.type === "event") {
    if (!input.name || !(SITE_EVENTS as readonly string[]).includes(input.name)) return false;
    await db.siteEvent.create({
      data: { day, name: input.name, path, visitorHash: hash, sessionId, props: cleanProps(input.props) },
    });
    return true;
  }
  await db.siteVisit.create({
    data: {
      day,
      path,
      visitorHash: hash,
      sessionId,
      referrerHost: referrerHost(input.referrer, ctx.ownHost),
      utmSource: clip(input.utm?.source, 60),
      utmMedium: clip(input.utm?.medium, 60),
      utmCampaign: clip(input.utm?.campaign, 80),
      device: agent.device,
      browser: agent.browser,
      os: agent.os,
      city: clip(input.city, 60),
      locale: clip(input.locale, 8),
      signedIn: ctx.signedIn,
    },
  });
  return true;
}

/** Deletes raw rows past the retention window. */
export async function pruneSiteAnalytics(db: PrismaClient, retentionDays: number, now = new Date()) {
  const before = istDay(new Date(now.getTime() - retentionDays * 86_400_000));
  const [v, e] = await Promise.all([
    db.siteVisit.deleteMany({ where: { day: { lt: before } } }),
    db.siteEvent.deleteMany({ where: { day: { lt: before } } }),
  ]);
  return { visits: v.count, events: e.count };
}

// ── Report ──────────────────────────────────────────────────────────────

export type Range = { from: Date; to: Date; days: number };

/** The last `days` days up to today (IST), plus the same-length period before it. */
export function rangeFor(days: number, now = new Date()): { current: Range; previous: Range } {
  const n = Math.min(Math.max(Math.round(days), 1), 365);
  const to = istDay(now);
  const from = new Date(to.getTime() - (n - 1) * 86_400_000);
  const pTo = new Date(from.getTime() - 86_400_000);
  const pFrom = new Date(pTo.getTime() - (n - 1) * 86_400_000);
  return { current: { from, to, days: n }, previous: { from: pFrom, to: pTo, days: n } };
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

function dayKeys(r: Range): string[] {
  return Array.from({ length: r.days }, (_, i) => dayKey(new Date(r.from.getTime() + i * 86_400_000)));
}

type Count = { key: string; count: number };

function top<T extends string | null>(rows: Array<{ k: T; n: number }>, limit = 10): Count[] {
  return rows
    .filter((r) => r.k !== null && r.k !== "")
    .sort((a, b) => b.n - a.n)
    .slice(0, limit)
    .map((r) => ({ key: r.k as string, count: r.n }));
}

/** Percent change from `prev` to `cur`, or null when there is nothing to compare with. */
export function change(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

async function trafficTotals(db: PrismaClient, r: Range) {
  const where = { day: { gte: r.from, lte: r.to } };
  const [views, visitorRows, sessionRows] = await Promise.all([
    db.siteVisit.count({ where }),
    db.siteVisit.groupBy({ by: ["day", "visitorHash"], where }),
    db.siteVisit.groupBy({ by: ["sessionId"], where: { ...where, sessionId: { not: null } } }),
  ]);
  return { views, visitors: visitorRows.length, sessions: sessionRows.length };
}

async function businessTotals(db: PrismaClient, r: Range) {
  const created = { gte: r.from, lt: new Date(r.to.getTime() + 86_400_000) };
  const [signups, bookings, completed, cancelled, revenue] = await Promise.all([
    db.user.count({ where: { createdAt: created } }),
    db.appointment.count({ where: { createdAt: created, status: { notIn: ["HELD", "EXPIRED"] } } }),
    db.appointment.count({ where: { createdAt: created, status: "COMPLETED" } }),
    db.appointment.count({ where: { createdAt: created, status: { in: ["CANCELLED", "NO_SHOW"] } } }),
    db.payment.aggregate({ _sum: { amountPaise: true }, _count: true, where: { paidAt: created, status: { in: ["PAID", "PARTIALLY_REFUNDED"] } } }),
  ]);
  return {
    signups,
    bookings,
    completed,
    cancelled,
    revenuePaise: revenue._sum.amountPaise ?? 0,
    payments: revenue._count,
  };
}

/**
 * Everything Admin → Analytics shows for the last `days` days: traffic,
 * sources, devices, searches, the booking funnel and the business numbers,
 * each with the previous period for comparison.
 */
export async function getAnalyticsReport(db: PrismaClient, days: number, now = new Date()) {
  const { current: r, previous: p } = rangeFor(days, now);
  const where = { day: { gte: r.from, lte: r.to } };
  const createdIn = { gte: r.from, lt: new Date(r.to.getTime() + 86_400_000) };

  const [
    traffic,
    trafficPrev,
    business,
    businessPrev,
    viewsByDay,
    visitorsByDay,
    pages,
    refs,
    utm,
    devices,
    browsers,
    oses,
    cities,
    locales,
    events,
    searches,
    landing,
    bookingsByDay,
    bookingsByModality,
    bookingsBySource,
    topDoctors,
    revenueByPurpose,
  ] = await Promise.all([
    trafficTotals(db, r),
    trafficTotals(db, p),
    businessTotals(db, r),
    businessTotals(db, p),
    db.siteVisit.groupBy({ by: ["day"], where, _count: true }),
    db.siteVisit.groupBy({ by: ["day", "visitorHash"], where }),
    db.siteVisit.groupBy({ by: ["path"], where, _count: true, orderBy: { _count: { path: "desc" } }, take: 15 }),
    db.siteVisit.groupBy({ by: ["referrerHost"], where: { ...where, referrerHost: { not: null } }, _count: true }),
    db.siteVisit.groupBy({ by: ["utmSource", "utmMedium", "utmCampaign"], where: { ...where, utmSource: { not: null } }, _count: true }),
    db.siteVisit.groupBy({ by: ["device"], where, _count: true }),
    db.siteVisit.groupBy({ by: ["browser"], where, _count: true }),
    db.siteVisit.groupBy({ by: ["os"], where, _count: true }),
    db.siteVisit.groupBy({ by: ["city"], where, _count: true }),
    db.siteVisit.groupBy({ by: ["locale"], where, _count: true }),
    db.siteEvent.groupBy({ by: ["name"], where, _count: true }),
    db.siteEvent.findMany({ where: { ...where, name: "search" }, select: { props: true }, take: 5000, orderBy: { createdAt: "desc" } }),
    db.siteVisit.findMany({
      where: { ...where, sessionId: { not: null } },
      select: { sessionId: true, path: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 20000,
    }),
    db.appointment.groupBy({ by: ["createdAt"], where: { createdAt: createdIn, status: { notIn: ["HELD", "EXPIRED"] } }, _count: true }),
    db.appointment.groupBy({ by: ["modality"], where: { createdAt: createdIn, status: { notIn: ["HELD", "EXPIRED"] } }, _count: true }),
    db.appointment.groupBy({ by: ["source"], where: { createdAt: createdIn, status: { notIn: ["HELD", "EXPIRED"] } }, _count: true }),
    db.appointment.groupBy({
      by: ["doctorProfileId"],
      where: { createdAt: createdIn, status: { notIn: ["HELD", "EXPIRED"] } },
      _count: true,
      orderBy: { _count: { doctorProfileId: "desc" } },
      take: 8,
    }),
    db.payment.groupBy({ by: ["purpose"], where: { paidAt: createdIn, status: { in: ["PAID", "PARTIALLY_REFUNDED"] } }, _sum: { amountPaise: true }, _count: true }),
  ]);

  // Per-day series.
  const keys = dayKeys(r);
  const views = new Map(viewsByDay.map((d) => [dayKey(d.day), d._count]));
  const uniq = new Map<string, number>();
  for (const v of visitorsByDay) uniq.set(dayKey(v.day), (uniq.get(dayKey(v.day)) ?? 0) + 1);
  const bookings = new Map<string, number>();
  for (const b of bookingsByDay) {
    const k = dayKey(istDay(b.createdAt));
    bookings.set(k, (bookings.get(k) ?? 0) + b._count);
  }
  const series = keys.map((k) => ({ date: k, views: views.get(k) ?? 0, visitors: uniq.get(k) ?? 0, bookings: bookings.get(k) ?? 0 }));

  // Searches: what people look for, and what finds nothing.
  const terms = new Map<string, { count: number; zero: number }>();
  const searchCities = new Map<string, number>();
  for (const s of searches) {
    const pr = (s.props ?? {}) as { q?: string; city?: string; results?: number };
    const q = (pr.q ?? "").trim().toLowerCase();
    if (q) {
      const t = terms.get(q) ?? { count: 0, zero: 0 };
      t.count += 1;
      if (pr.results === 0) t.zero += 1;
      terms.set(q, t);
    }
    const c = (pr.city ?? "").trim();
    if (c) searchCities.set(c, (searchCities.get(c) ?? 0) + 1);
  }
  const topSearches = [...terms.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 12).map(([key, v]) => ({ key, count: v.count, zero: v.zero }));
  const zeroSearches = [...terms.entries()].filter(([, v]) => v.zero > 0).sort((a, b) => b[1].zero - a[1].zero).slice(0, 10).map(([key, v]) => ({ key, count: v.zero }));

  // Landing pages and pages per session.
  const firstPage = new Map<string, string>();
  const pagesPerSession = new Map<string, number>();
  for (const v of landing) {
    const sid = v.sessionId!;
    if (!firstPage.has(sid)) firstPage.set(sid, v.path);
    pagesPerSession.set(sid, (pagesPerSession.get(sid) ?? 0) + 1);
  }
  const landingCounts = new Map<string, number>();
  for (const pth of firstPage.values()) landingCounts.set(pth, (landingCounts.get(pth) ?? 0) + 1);
  const sessionsCounted = pagesPerSession.size;
  const singlePage = [...pagesPerSession.values()].filter((n) => n === 1).length;

  // Funnel from events (unique visitors per step would need joins; counts are enough here).
  const ev = new Map(events.map((e) => [e.name, e._count]));
  const funnel = [
    { key: "Visitors", count: traffic.visitors },
    { key: "Searched", count: ev.get("search") ?? 0 },
    { key: "Viewed a doctor", count: ev.get("doctor_view") ?? 0 },
    { key: "Started booking", count: ev.get("book_start") ?? 0 },
    { key: "Booked", count: ev.get("book_done") ?? 0 },
  ];

  const doctorRows = topDoctors.length
    ? await db.doctorProfile.findMany({
        where: { id: { in: topDoctors.map((d) => d.doctorProfileId) } },
        select: { id: true, slug: true, user: { select: { name: true } } },
      })
    : [];
  const doctorName = new Map(doctorRows.map((d) => [d.id, { name: d.user.name, slug: d.slug }]));

  return {
    range: { from: dayKey(r.from), to: dayKey(r.to), days: r.days },
    totals: {
      views: traffic.views,
      visitors: traffic.visitors,
      sessions: traffic.sessions,
      pagesPerSession: sessionsCounted ? Math.round((landing.length / sessionsCounted) * 10) / 10 : 0,
      bounceRate: sessionsCounted ? Math.round((singlePage / sessionsCounted) * 100) : 0,
      ...business,
      conversion: traffic.visitors ? Math.round((business.bookings / traffic.visitors) * 1000) / 10 : 0,
    },
    change: {
      views: change(traffic.views, trafficPrev.views),
      visitors: change(traffic.visitors, trafficPrev.visitors),
      signups: change(business.signups, businessPrev.signups),
      bookings: change(business.bookings, businessPrev.bookings),
      revenue: change(business.revenuePaise, businessPrev.revenuePaise),
    },
    series,
    pages: pages.map((x) => ({ key: x.path, count: x._count })),
    landing: [...landingCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([key, count]) => ({ key, count })),
    // The referrer is sent with a visit's first page only, so sources are counted per visit.
    referrers: top([
      ...refs.map((x) => ({ k: x.referrerHost, n: x._count })),
      { k: "Direct or unknown", n: Math.max(0, traffic.sessions - refs.reduce((a, x) => a + x._count, 0)) },
    ]),
    campaigns: utm
      .map((x) => ({ key: [x.utmSource, x.utmMedium, x.utmCampaign].filter(Boolean).join(" / "), count: x._count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    devices: top(devices.map((x) => ({ k: x.device, n: x._count }))),
    browsers: top(browsers.map((x) => ({ k: x.browser, n: x._count })), 6),
    os: top(oses.map((x) => ({ k: x.os, n: x._count })), 6),
    cities: top(cities.map((x) => ({ k: x.city, n: x._count }))),
    searchCities: [...searchCities.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([key, count]) => ({ key, count })),
    locales: top(locales.map((x) => ({ k: x.locale, n: x._count })), 10),
    events: SITE_EVENTS.map((name) => ({ key: name, count: ev.get(name) ?? 0 })),
    topSearches,
    zeroSearches,
    funnel,
    bookings: {
      byModality: bookingsByModality.map((x) => ({ key: x.modality, count: x._count })),
      bySource: bookingsBySource.map((x) => ({ key: x.source, count: x._count })),
      topDoctors: topDoctors.map((d) => ({
        key: doctorName.get(d.doctorProfileId)?.name ?? "Doctor",
        slug: doctorName.get(d.doctorProfileId)?.slug ?? null,
        count: d._count,
      })),
    },
    revenue: revenueByPurpose.map((x) => ({ key: x.purpose, count: x._count, amountPaise: x._sum.amountPaise ?? 0 })),
  };
}

export type AnalyticsReport = Awaited<ReturnType<typeof getAnalyticsReport>>;
