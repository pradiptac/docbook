import { createHash } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { getRedisConnection } from "@docbook/queue";
import { reachEventsSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { notifyUser } from "../engagement/inbox";
import { utcToIstParts } from "../appointments/time";

/**
 * Listing reach: impressions and clicks on featured and sponsored doctor
 * cards. The beacon only touches Redis (dedupe + counters); a worker step
 * folds the counters into the database once a minute. Without Redis an
 * in-process store does the same and is flushed lazily.
 */

const SEEN_TTL_SEC = 26 * 3600;
const QUOTA_TTL_SEC = 35 * 86400;
const PENDING_KEY = "reach:pending";

/** Crawlers, link previews, headless browsers and scripts are never counted. */
const BOT_UA =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|whatsapp|telegram|discord|skype|preview|headless|lighthouse|pagespeed|phantom|puppeteer|playwright|selenium|curl|wget|python|httpclient|axios|node-fetch|undici|go-http|java\/|okhttp|libwww|scrapy|monitor|uptime|pingdom/i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  const v = ua?.trim() ?? "";
  if (v.length < 12) return true;
  return BOT_UA.test(v);
}

/** IST calendar day key (YYYY-MM-DD). */
export function reachDay(now = new Date()): string {
  const p = utcToIstParts(now);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * Who is looking, for "once per viewer per day": the signed-in user, else a
 * one-way hash of address + browser + day (no cookie, nothing stored).
 */
export function viewerKey(input: { userId?: string | null; ip?: string | null; userAgent?: string | null; day: string }): string {
  if (input.userId) return `u:${input.userId}`;
  return `a:${createHash("sha256").update(`${input.ip ?? ""}|${input.userAgent ?? ""}|${input.day}`).digest("base64url").slice(0, 22)}`;
}

/* ---------------- Store ---------------- */

export type ReachStore = {
  /** True the first time a key is seen inside the TTL. */
  firstSeen(key: string, ttlSec: number): Promise<boolean>;
  addPending(field: string, by: number): Promise<void>;
  /** Take (and clear) every pending counter. */
  takePending(): Promise<Map<string, number>>;
  /**
   * Count one sponsored view against the campaign's quota. False once the
   * quota is used up (the view is dropped, never charged).
   */
  reserveView(campaignId: string, purchased: number, seedDelivered: () => Promise<number>): Promise<boolean>;
  kind: "redis" | "memory";
};

export function createMemoryReachStore(): ReachStore {
  const seen = new Map<string, number>();
  const pending = new Map<string, number>();
  const delivered = new Map<string, number>();
  return {
    kind: "memory",
    async firstSeen(key, ttlSec) {
      const now = Date.now();
      const until = seen.get(key);
      if (until && until > now) return false;
      seen.set(key, now + ttlSec * 1000);
      if (seen.size > 50_000) {
        for (const [k, v] of seen) if (v <= now) seen.delete(k);
      }
      return true;
    },
    async addPending(field, by) {
      pending.set(field, (pending.get(field) ?? 0) + by);
    },
    async takePending() {
      const out = new Map(pending);
      pending.clear();
      return out;
    },
    async reserveView(campaignId, purchased, seed) {
      if (!delivered.has(campaignId)) delivered.set(campaignId, await seed());
      const v = delivered.get(campaignId)! + 1;
      if (v > purchased) return false;
      delivered.set(campaignId, v);
      return true;
    },
  };
}

const RESERVE_LUA = `
local v = redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[2])
if v > tonumber(ARGV[1]) then
  redis.call('DECR', KEYS[1])
  return 0
end
return 1`;

type RedisLike = NonNullable<ReturnType<typeof getRedisConnection>>;

export function createRedisReachStore(redis: RedisLike): ReachStore {
  return {
    kind: "redis",
    async firstSeen(key, ttlSec) {
      const r = await redis.set(`reach:seen:${key}`, "1", "EX", ttlSec, "NX");
      return r === "OK";
    },
    async addPending(field, by) {
      await redis.hincrby(PENDING_KEY, field, by);
    },
    async takePending() {
      // Rename first so new events keep landing in a fresh hash while we read.
      const tmp = `${PENDING_KEY}:flush:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
      try {
        await redis.rename(PENDING_KEY, tmp);
      } catch {
        return new Map();
      }
      const all = await redis.hgetall(tmp);
      await redis.del(tmp);
      return new Map(Object.entries(all).map(([k, v]) => [k, Number(v) || 0]));
    },
    async reserveView(campaignId, purchased, seed) {
      const key = `reach:delivered:${campaignId}`;
      if (!(await redis.exists(key))) {
        await redis.set(key, String(await seed()), "EX", QUOTA_TTL_SEC, "NX");
      }
      const ok = await redis.eval(RESERVE_LUA, 1, key, String(purchased), String(QUOTA_TTL_SEC));
      return Number(ok) === 1;
    },
  };
}

let memoryStore: ReachStore | null = null;

/** Redis when REDIS_URL is set, else one in-process store. */
export function getReachStore(): ReachStore {
  const redis = getRedisConnection();
  if (redis) return createRedisReachStore(redis);
  return (memoryStore ??= createMemoryReachStore());
}

/* ---------------- Record (beacon) ---------------- */

type CampaignInfo = { doctorProfileId: string; purchased: number; active: boolean; at: number };
const campaignCache = new Map<string, CampaignInfo>();
const CAMPAIGN_CACHE_MS = 60_000;

async function campaignInfo(db: PrismaClient, id: string, now: Date): Promise<CampaignInfo | null> {
  const hit = campaignCache.get(id);
  if (hit && now.getTime() - hit.at < CAMPAIGN_CACHE_MS) return hit;
  const c = await db.reachCampaign.findUnique({ where: { id }, select: { doctorProfileId: true, viewsPurchased: true, status: true, endsAt: true } });
  if (!c) return null;
  const info = {
    doctorProfileId: c.doctorProfileId,
    purchased: c.viewsPurchased,
    active: c.status === "ACTIVE" && (!c.endsAt || c.endsAt > now),
    at: now.getTime(),
  };
  campaignCache.set(id, info);
  return info;
}

/** Test helper. */
export function resetReachCaches() {
  campaignCache.clear();
  memoryStore = null;
}

export type RecordResult = { accepted: number; duplicate: number; dropped: number; bot: boolean };

/**
 * Count a batch of listing events: once per viewer, card and day; sponsored
 * views only while the campaign has views left.
 */
export async function recordListingEvents(
  db: PrismaClient,
  store: ReachStore,
  raw: unknown,
  ctx: { userId?: string | null; ip?: string | null; userAgent?: string | null },
  now = new Date(),
): Promise<RecordResult> {
  const parsed = reachEventsSchema.safeParse(raw ?? {});
  if (!parsed.success) throw new AuthorizationError("VALIDATION_ERROR", "Bad events.", 400);
  if (isBotUserAgent(ctx.userAgent)) return { accepted: 0, duplicate: 0, dropped: parsed.data.events.length, bot: true };
  const day = reachDay(now);
  const viewer = viewerKey({ ...ctx, day });
  const out: RecordResult = { accepted: 0, duplicate: 0, dropped: 0, bot: false };
  for (const e of parsed.data.events) {
    const campaignId = e.p === "sponsored" ? e.c ?? "" : "";
    if (e.p === "sponsored") {
      if (!campaignId) {
        out.dropped += 1;
        continue;
      }
      const info = await campaignInfo(db, campaignId, now);
      if (!info || info.doctorProfileId !== e.d || !info.active) {
        out.dropped += 1;
        continue;
      }
      if (!(await store.firstSeen(`${day}:${viewer}:s:${campaignId}:${e.t}`, SEEN_TTL_SEC))) {
        out.duplicate += 1;
        continue;
      }
      if (e.t === "i") {
        const ok = await store.reserveView(campaignId, info.purchased, async () => {
          const c = await db.reachCampaign.findUnique({ where: { id: campaignId }, select: { viewsDelivered: true } });
          return c?.viewsDelivered ?? info.purchased;
        });
        if (!ok) {
          out.dropped += 1;
          continue;
        }
      }
    } else if (!(await store.firstSeen(`${day}:${viewer}:f:${e.d}:${e.t}`, SEEN_TTL_SEC))) {
      out.duplicate += 1;
      continue;
    }
    await store.addPending(`${day}|${e.d}|${e.p}|${campaignId}|${e.t}`, 1);
    out.accepted += 1;
  }
  return out;
}

/* ---------------- Flush (worker) ---------------- */

/**
 * Fold pending counters into daily stats and campaign totals; campaigns that
 * reached their views (or ran out of time) are completed.
 */
export async function flushListingEvents(db: PrismaClient, store: ReachStore, now = new Date()): Promise<{ rows: number; completed: number }> {
  const pending = await store.takePending();
  type Agg = { day: string; doctorProfileId: string; placement: string; campaignId: string; impressions: number; clicks: number };
  const agg = new Map<string, Agg>();
  for (const [field, n] of pending) {
    const [day, d, p, c, t] = field.split("|");
    if (!day || !d || !p || (t !== "i" && t !== "c") || n <= 0) continue;
    const key = `${day}|${d}|${p}|${c ?? ""}`;
    const a = agg.get(key) ?? { day, doctorProfileId: d, placement: p, campaignId: c ?? "", impressions: 0, clicks: 0 };
    if (t === "i") a.impressions += n;
    else a.clicks += n;
    agg.set(key, a);
  }
  let rows = 0;
  if (agg.size) {
    const ids = [...new Set([...agg.values()].map((a) => a.doctorProfileId))];
    const known = new Set((await db.doctorProfile.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((d) => d.id));
    for (const a of agg.values()) {
      if (!known.has(a.doctorProfileId)) continue;
      const day = new Date(`${a.day}T00:00:00.000Z`);
      await db.listingStatDay.upsert({
        where: { doctorProfileId_placement_campaignId_day: { doctorProfileId: a.doctorProfileId, placement: a.placement, campaignId: a.campaignId, day } },
        create: { doctorProfileId: a.doctorProfileId, placement: a.placement, campaignId: a.campaignId, day, impressions: a.impressions, clicks: a.clicks },
        update: { impressions: { increment: a.impressions }, clicks: { increment: a.clicks } },
      });
      if (a.placement === "sponsored" && a.campaignId) {
        await db.reachCampaign.updateMany({
          where: { id: a.campaignId },
          data: { viewsDelivered: { increment: a.impressions }, clicks: { increment: a.clicks } },
        });
      }
      rows += 1;
    }
  }
  const completed = await completeFinishedCampaigns(db, now);
  return { rows, completed };
}

/** Delivered or past their end date: COMPLETED, and the doctor is told. */
export async function completeFinishedCampaigns(db: PrismaClient, now = new Date()): Promise<number> {
  const active = await db.reachCampaign.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, viewsDelivered: true, viewsPurchased: true, endsAt: true, clicks: true, doctor: { select: { userId: true } } },
    take: 500,
  });
  let n = 0;
  for (const c of active) {
    const delivered = c.viewsDelivered >= c.viewsPurchased;
    const expired = c.endsAt != null && c.endsAt <= now;
    if (!delivered && !expired) continue;
    const r = await db.reachCampaign.updateMany({ where: { id: c.id, status: "ACTIVE" }, data: { status: "COMPLETED", completedAt: now } });
    if (r.count !== 1) continue;
    campaignCache.delete(c.id);
    n += 1;
    await notifyUser(
      db,
      {
        userId: c.doctor.userId,
        kind: "system",
        title: delivered ? "Your sponsored views are delivered" : "Your sponsored listing has ended",
        body: `${Math.min(c.viewsDelivered, c.viewsPurchased).toLocaleString("en-IN")} of ${c.viewsPurchased.toLocaleString("en-IN")} views, ${c.clicks.toLocaleString("en-IN")} profile visits.`,
        href: "/doctor/reach",
      },
      { now },
    );
  }
  return n;
}
