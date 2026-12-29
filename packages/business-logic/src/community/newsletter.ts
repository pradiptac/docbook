import { createHmac, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { newsletterSubscribeSchema, productUpdateSchema } from "@docbook/validation";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { DEFAULT_PLATFORM_NAME, getPlatformBranding } from "../settings/branding";
import { utcToIstParts } from "../appointments/time";
import { appUrl, fail, getCommunityConfig, parseInput } from "./config";

const DAY_MS = 86_400_000;
/** A confirmation link works for this long. */
export const CONFIRM_TTL_MS = 7 * DAY_MS;
/** One confirmation email per address in this window. */
const CONFIRM_RESEND_MS = 10 * 60_000;
/** Subscribers emailed per worker run. */
export const SEND_BATCH = 200;

/* ---------------- Signed tokens ---------------- */

export type NewsletterTokenPurpose = "confirm" | "unsub";
export type NewsletterFlags = { digest: boolean; productUpdates: boolean };

export function newsletterSecret(): string {
  const s = process.env.NEWSLETTER_SECRET?.trim() || process.env.BETTER_AUTH_SECRET?.trim();
  if (!s) fail("CONFIG_ERROR", "Newsletter signing secret is not configured.", 500);
  return s;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function flagCode(f: NewsletterFlags): string {
  return `${f.digest ? "d" : ""}${f.productUpdates ? "p" : ""}` || "n";
}

/**
 * `id.flags.exp.sig`, signed over purpose, id, flags, expiry and the email,
 * so a token only works for its own address and purpose. Unsubscribe tokens
 * never expire (exp 0); confirmation tokens carry the choices to apply.
 */
export function createNewsletterToken(
  input: { id: string; email: string; purpose: NewsletterTokenPurpose; flags?: NewsletterFlags },
  secret: string,
  now = Date.now(),
): string {
  const flags = input.purpose === "unsub" ? "u" : flagCode(input.flags ?? { digest: true, productUpdates: false });
  const exp = input.purpose === "confirm" ? now + CONFIRM_TTL_MS : 0;
  const sig = sign(`${input.purpose}.${input.id}.${flags}.${exp}.${input.email.toLowerCase()}`, secret);
  return `${input.id}.${flags}.${exp}.${sig}`;
}

export type ParsedNewsletterToken = { id: string; flags: string; exp: number; sig: string };

export function parseNewsletterToken(token: string): ParsedNewsletterToken | null {
  const parts = token.trim().split(".");
  if (parts.length !== 4) return null;
  const [id, flags, expRaw, sig] = parts as [string, string, string, string];
  const exp = Number(expRaw);
  if (!/^[a-z0-9]{8,40}$/i.test(id) || !/^[dpnu]{1,2}$/.test(flags) || !Number.isInteger(exp) || !sig) return null;
  return { id, flags, exp, sig };
}

export function verifyNewsletterToken(
  parsed: ParsedNewsletterToken,
  purpose: NewsletterTokenPurpose,
  email: string,
  secret: string,
  now = Date.now(),
): boolean {
  if (purpose === "unsub" ? parsed.flags !== "u" || parsed.exp !== 0 : parsed.flags === "u" || parsed.exp < now) return false;
  const expected = Buffer.from(sign(`${purpose}.${parsed.id}.${parsed.flags}.${parsed.exp}.${email.toLowerCase()}`, secret));
  const given = Buffer.from(parsed.sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function flagsFrom(code: string): NewsletterFlags {
  return { digest: code.includes("d"), productUpdates: code.includes("p") };
}

/** "pr****@gmail.com" style, for pages reached by a token. */
export function maskEmail(email: string): string {
  const [user = "", domain = ""] = email.split("@");
  const keep = user.slice(0, Math.min(2, Math.max(1, user.length - 1)));
  return `${keep}${"*".repeat(Math.max(2, user.length - keep.length))}@${domain}`;
}

export function unsubscribeLinks(sub: { id: string; email: string }, secret: string) {
  const token = createNewsletterToken({ id: sub.id, email: sub.email, purpose: "unsub" }, secret);
  const base = appUrl();
  return {
    token,
    pageUrl: `${base}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`,
    oneClickUrl: `${base}/api/v1/newsletter/unsubscribe?token=${encodeURIComponent(token)}`,
  };
}

/** RFC 8058 one-click unsubscribe headers. */
export function listUnsubscribeHeaders(oneClickUrl: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${oneClickUrl}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

/* ---------------- Subscribe, confirm, unsubscribe ---------------- */

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function emailShell(platformName: string, inner: string, footer: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f3f8f7;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#17312e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f8f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;border:1px solid #dcebe8">
<tr><td style="padding:22px 26px 8px;font-size:18px;font-weight:700;color:#0f766e">${escapeHtml(platformName)}</td></tr>
<tr><td style="padding:4px 26px 22px;font-size:15px;line-height:1.6">${inner}</td></tr>
<tr><td style="padding:14px 26px 20px;border-top:1px solid #e6efed;font-size:12px;line-height:1.5;color:#5b6f6c">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:600;padding:11px 20px;border-radius:10px">${escapeHtml(label)}</a>`;
}

export function confirmationEmail(input: { platformName: string; confirmUrl: string; flags: NewsletterFlags }) {
  const what = [
    input.flags.digest ? "a monthly digest of new health articles and doctor answers" : null,
    input.flags.productUpdates ? "a short product update for doctors and clinics, about four times a year" : null,
  ]
    .filter(Boolean)
    .join(" and ");
  const subject = `Confirm your ${input.platformName} newsletter`;
  const text = [
    "Hello,",
    "",
    `Someone (hopefully you) asked to receive ${what || "our newsletter"} from ${input.platformName}.`,
    "Confirm with this link (valid for 7 days):",
    input.confirmUrl,
    "",
    "If this wasn't you, ignore this email and nothing will be sent.",
  ].join("\n");
  const html = emailShell(
    input.platformName,
    `<p style="margin:0 0 12px">Hello,</p><p style="margin:0 0 16px">Someone (hopefully you) asked to receive ${escapeHtml(
      what || "our newsletter",
    )} from ${escapeHtml(input.platformName)}.</p><p style="margin:0 0 18px">${button(input.confirmUrl, "Confirm my subscription")}</p><p style="margin:0;color:#5b6f6c;font-size:13px">The link is valid for 7 days.</p>`,
    "If this wasn't you, ignore this email and nothing will be sent.",
  );
  return { subject, text, html };
}

/**
 * Footer sign-up. Always answers the same way (no hint whether the address is
 * known). Sends a confirmation email whose signed link carries the choices.
 */
export async function subscribeNewsletter(
  db: PrismaClient,
  raw: unknown,
  options: { email?: EmailProvider; secret?: string; now?: Date } = {},
) {
  const input = parseInput(newsletterSubscribeSchema, raw);
  if (input.website?.trim()) return { ok: true as const };
  if (!input.digest && !input.productUpdates) fail("VALIDATION_ERROR", "Choose at least one newsletter.", 400);
  const now = options.now ?? new Date();
  const email = input.email.toLowerCase();
  const existing = await db.newsletterSubscriber.findUnique({ where: { email } });
  if (existing?.status === "ACTIVE" && (!input.digest || existing.digest) && (!input.productUpdates || existing.productUpdates)) {
    return { ok: true as const };
  }
  if (existing?.confirmSentAt && now.getTime() - existing.confirmSentAt.getTime() < CONFIRM_RESEND_MS) {
    return { ok: true as const };
  }
  const sub = existing
    ? await db.newsletterSubscriber.update({
        where: { id: existing.id },
        data: { confirmSentAt: now, ...(existing.status === "ACTIVE" ? {} : { consentAt: now }) },
      })
    : await db.newsletterSubscriber.create({
        data: { email, status: "PENDING", digest: input.digest, productUpdates: input.productUpdates, consentAt: now, confirmSentAt: now },
      });
  const flags = { digest: input.digest, productUpdates: input.productUpdates };
  const token = createNewsletterToken({ id: sub.id, email, purpose: "confirm", flags }, options.secret ?? newsletterSecret(), now.getTime());
  const branding = await getPlatformBranding(db).catch(() => ({ platformName: DEFAULT_PLATFORM_NAME }));
  const msg = confirmationEmail({
    platformName: branding.platformName,
    confirmUrl: `${appUrl()}/newsletter/confirm?token=${encodeURIComponent(token)}`,
    flags,
  });
  await (options.email ?? getEmailProvider()).send({ to: email, ...msg }).catch(() => null);
  return { ok: true as const };
}

async function subscriberFromToken(
  db: PrismaClient,
  token: string,
  purpose: NewsletterTokenPurpose,
  secret: string,
  now: number,
) {
  const parsed = parseNewsletterToken(token);
  if (!parsed) fail("INVALID_TOKEN", "This link is not valid.", 400);
  const sub = await db.newsletterSubscriber.findUnique({ where: { id: parsed.id } });
  if (!sub || !verifyNewsletterToken(parsed, purpose, sub.email, secret, now)) {
    fail("INVALID_TOKEN", purpose === "confirm" ? "This link is not valid or has expired. Please sign up again." : "This link is not valid.", 400);
  }
  return { sub, parsed };
}

/** Double opt-in: the click in the confirmation email turns the subscription on. */
export async function confirmNewsletter(db: PrismaClient, token: string, options: { secret?: string; now?: Date } = {}) {
  const now = options.now ?? new Date();
  const { sub, parsed } = await subscriberFromToken(db, token, "confirm", options.secret ?? newsletterSecret(), now.getTime());
  const flags = flagsFrom(parsed.flags);
  const wasActive = sub.status === "ACTIVE";
  const updated = await db.newsletterSubscriber.update({
    where: { id: sub.id },
    data: {
      status: "ACTIVE",
      confirmedAt: now,
      unsubscribedAt: null,
      digest: wasActive ? sub.digest || flags.digest : flags.digest,
      productUpdates: wasActive ? sub.productUpdates || flags.productUpdates : flags.productUpdates,
    },
  });
  return { email: maskEmail(updated.email), digest: updated.digest, productUpdates: updated.productUpdates };
}

/** Who a manage/unsubscribe link belongs to (masked), without changing anything. */
export async function describeUnsubscribeToken(db: PrismaClient, token: string, options: { secret?: string } = {}) {
  const { sub } = await subscriberFromToken(db, token, "unsub", options.secret ?? newsletterSecret(), Date.now());
  return { email: maskEmail(sub.email), status: sub.status, digest: sub.digest, productUpdates: sub.productUpdates };
}

/** One-click unsubscribe from everything. Safe to repeat. */
export async function unsubscribeNewsletter(db: PrismaClient, token: string, options: { secret?: string; now?: Date } = {}) {
  const now = options.now ?? new Date();
  const { sub } = await subscriberFromToken(db, token, "unsub", options.secret ?? newsletterSecret(), now.getTime());
  if (sub.status !== "UNSUBSCRIBED") {
    await db.newsletterSubscriber.update({ where: { id: sub.id }, data: { status: "UNSUBSCRIBED", unsubscribedAt: now } });
  }
  return { ok: true as const, email: maskEmail(sub.email) };
}

/* ---------------- Monthly digest ---------------- */

export type DigestContent = {
  articles: Array<{ slug: string; title: string; summary: string; readingMinutes: number }>;
  questions: Array<{ slug: string; title: string; speciality: string }>;
};

export async function buildDigestContent(db: PrismaClient, since: Date, until: Date): Promise<DigestContent> {
  const [articles, questions] = await Promise.all([
    db.healthArticle.findMany({
      where: { status: "PUBLISHED", publishedAt: { gte: since, lt: until } },
      orderBy: { publishedAt: "desc" },
      take: 6,
      select: { slug: true, title: true, summary: true, readingMinutes: true },
    }),
    db.healthQuestion.findMany({
      where: { status: "ANSWERED", answeredAt: { gte: since, lt: until }, answers: { some: { status: "PUBLISHED" } } },
      orderBy: { answeredAt: "desc" },
      take: 6,
      select: { slug: true, title: true, speciality: { select: { name: true } } },
    }),
  ]);
  return { articles, questions: questions.map((q) => ({ slug: q.slug, title: q.title, speciality: q.speciality.name })) };
}

export function istMonthKey(now: Date): string {
  const p = utcToIstParts(now);
  return `${p.year}-${String(p.month).padStart(2, "0")}`;
}

function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function digestEmail(input: {
  platformName: string;
  periodKey: string;
  content: DigestContent;
  unsubscribeUrl: string;
  base?: string;
}) {
  const base = input.base ?? appUrl();
  const label = monthLabel(input.periodKey);
  const subject = `${input.platformName} health digest: ${label}`;
  const text = [
    `Your ${input.platformName} health digest for ${label}`,
    "",
    ...(input.content.articles.length ? ["New articles", ...input.content.articles.map((a) => `- ${a.title} (${a.readingMinutes} min): ${base}/health/${a.slug}`), ""] : []),
    ...(input.content.questions.length
      ? ["Doctors answered", ...input.content.questions.map((q) => `- ${q.title} [${q.speciality}]: ${base}/questions/${q.slug}`), ""]
      : []),
    "This digest is general information, not medical advice. In an emergency call 112.",
    "",
    `Unsubscribe: ${input.unsubscribeUrl}`,
  ].join("\n");
  const articles = input.content.articles
    .map(
      (a) =>
        `<tr><td style="padding:10px 0;border-bottom:1px solid #eef4f3"><a href="${escapeHtml(`${base}/health/${a.slug}`)}" style="color:#0f766e;font-weight:600;text-decoration:none">${escapeHtml(a.title)}</a><div style="font-size:13px;color:#5b6f6c;margin-top:3px">${escapeHtml(a.summary)} · ${a.readingMinutes} min read</div></td></tr>`,
    )
    .join("");
  const questions = input.content.questions
    .map(
      (q) =>
        `<tr><td style="padding:9px 0;border-bottom:1px solid #eef4f3"><a href="${escapeHtml(`${base}/questions/${q.slug}`)}" style="color:#17312e;text-decoration:none">${escapeHtml(q.title)}</a> <span style="font-size:12px;color:#0f766e;background:#e6f4f1;border-radius:999px;padding:2px 8px">${escapeHtml(q.speciality)}</span></td></tr>`,
    )
    .join("");
  const html = emailShell(
    input.platformName,
    `<p style="margin:0 0 4px;font-size:20px;font-weight:700">Your health digest</p><p style="margin:0 0 16px;color:#5b6f6c">${escapeHtml(label)}</p>${
      articles ? `<p style="margin:12px 0 2px;font-weight:700">New articles</p><table role="presentation" width="100%">${articles}</table>` : ""
    }${questions ? `<p style="margin:18px 0 2px;font-weight:700">Doctors answered</p><table role="presentation" width="100%">${questions}</table>` : ""}<p style="margin:20px 0 0">${button(`${base}/health`, "Read more on the site")}</p>`,
    `General information, not medical advice. In an emergency call 112.<br><a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#5b6f6c">Unsubscribe</a> with one click.`,
  );
  return { subject, text, html };
}

export function productUpdateEmail(input: { platformName: string; subject: string; body: string; unsubscribeUrl: string }) {
  const paragraphs = input.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const text = [...paragraphs.flatMap((p) => [p, ""]), `Unsubscribe: ${input.unsubscribeUrl}`].join("\n");
  const html = emailShell(
    input.platformName,
    `<p style="margin:0 0 14px;font-size:19px;font-weight:700">${escapeHtml(input.subject)}</p>${paragraphs
      .map((p) => `<p style="margin:0 0 12px">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
      .join("")}`,
    `You get this because you asked for product updates for doctors and clinics.<br><a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#5b6f6c">Unsubscribe</a> with one click.`,
  );
  return { subject: input.subject, text, html };
}

/** Window a digest covers: since the last sent digest (or 31 days), up to `until`. */
async function digestWindow(db: PrismaClient, until: Date, excludeId?: string) {
  const last = await db.newsletterIssue.findFirst({
    where: { kind: "DIGEST", status: "SENT", createdAt: { lt: until }, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const floor = new Date(until.getTime() - 31 * DAY_MS);
  const since = last && last.createdAt > floor ? last.createdAt : floor;
  return { since, until };
}

/** What the next digest would contain right now, rendered for the admin preview. */
export async function previewDigest(db: PrismaClient, now = new Date()) {
  const { since, until } = await digestWindow(db, now);
  const content = await buildDigestContent(db, since, until);
  const branding = await getPlatformBranding(db).catch(() => ({ platformName: DEFAULT_PLATFORM_NAME }));
  const periodKey = istMonthKey(now);
  const rendered = digestEmail({ platformName: branding.platformName, periodKey, content, unsubscribeUrl: `${appUrl()}/newsletter/unsubscribe` });
  const [recipients, existing] = await Promise.all([
    db.newsletterSubscriber.count({ where: { status: "ACTIVE", digest: true } }),
    db.newsletterIssue.findUnique({ where: { kind_periodKey: { kind: "DIGEST", periodKey } }, select: { status: true } }),
  ]);
  return {
    periodKey,
    since: since.toISOString(),
    until: until.toISOString(),
    content,
    empty: !content.articles.length && !content.questions.length,
    recipients,
    alreadyThisMonth: existing ? existing.status : null,
    ...rendered,
  };
}

/** Admin "Send now": queue this month's digest for the worker. */
export async function queueDigestNow(db: PrismaClient, adminId: string, now = new Date()) {
  const preview = await previewDigest(db, now);
  if (preview.empty) fail("NOTHING_TO_SEND", "There are no new articles or answered questions to send yet.", 400);
  const existing = await db.newsletterIssue.findUnique({
    where: { kind_periodKey: { kind: "DIGEST", periodKey: preview.periodKey } },
  });
  if (existing && existing.status !== "CANCELLED" && existing.status !== "SKIPPED") {
    fail("ALREADY_SENT", "This month's digest is already queued or sent.", 409);
  }
  const issue = existing
    ? await db.newsletterIssue.update({
        where: { id: existing.id },
        data: { status: "QUEUED", subject: preview.subject, cursor: null, recipientCount: 0, createdById: adminId, createdAt: now, startedAt: null, finishedAt: null },
      })
    : await db.newsletterIssue.create({
        data: { kind: "DIGEST", periodKey: preview.periodKey, subject: preview.subject, createdById: adminId, createdAt: now },
      });
  return { id: issue.id, status: issue.status, recipients: preview.recipients };
}

export async function previewProductUpdate(db: PrismaClient, raw: unknown) {
  const input = parseInput(productUpdateSchema, raw);
  const branding = await getPlatformBranding(db).catch(() => ({ platformName: DEFAULT_PLATFORM_NAME }));
  const recipients = await db.newsletterSubscriber.count({ where: { status: "ACTIVE", productUpdates: true } });
  return {
    recipients,
    ...productUpdateEmail({ platformName: branding.platformName, ...input, unsubscribeUrl: `${appUrl()}/newsletter/unsubscribe` }),
  };
}

export async function queueProductUpdate(db: PrismaClient, adminId: string, raw: unknown, now = new Date()) {
  const input = parseInput(productUpdateSchema, raw);
  const issue = await db.newsletterIssue.create({
    data: {
      kind: "PRODUCT_UPDATE",
      periodKey: `update-${now.getTime().toString(36)}`,
      subject: input.subject,
      body: input.body,
      createdById: adminId,
      createdAt: now,
    },
  });
  const recipients = await db.newsletterSubscriber.count({ where: { status: "ACTIVE", productUpdates: true } });
  return { id: issue.id, status: issue.status, recipients };
}

export async function cancelNewsletterIssue(db: PrismaClient, id: string) {
  const r = await db.newsletterIssue.updateMany({ where: { id, status: "QUEUED" }, data: { status: "CANCELLED" } });
  if (!r.count) fail("INVALID_TRANSITION", "Only queued sends can be cancelled.", 409);
  return { id, status: "CANCELLED" };
}

export async function getNewsletterOverview(db: PrismaClient) {
  const [byStatus, digest, updates, issues] = await Promise.all([
    db.newsletterSubscriber.groupBy({ by: ["status"], _count: { _all: true } }),
    db.newsletterSubscriber.count({ where: { status: "ACTIVE", digest: true } }),
    db.newsletterSubscriber.count({ where: { status: "ACTIVE", productUpdates: true } }),
    db.newsletterIssue.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
  ]);
  const counts: Record<string, number> = { PENDING: 0, ACTIVE: 0, UNSUBSCRIBED: 0 };
  for (const g of byStatus) counts[g.status] = g._count._all;
  return {
    subscribers: counts,
    digestAudience: digest,
    productAudience: updates,
    issues: issues.map((i) => ({
      id: i.id,
      kind: i.kind,
      periodKey: i.periodKey,
      subject: i.subject,
      status: i.status,
      recipientCount: i.recipientCount,
      createdAt: i.createdAt.toISOString(),
      finishedAt: i.finishedAt?.toISOString() ?? null,
    })),
  };
}

/**
 * Worker step (runs with the engagement sweep): on the configured day from
 * 9 am IST, queue this month's digest once (skipped when there is nothing
 * new), then send queued issues in batches.
 */
export async function runNewsletterStep(
  db: PrismaClient,
  now = new Date(),
  email: EmailProvider = getEmailProvider(),
  secret?: string,
): Promise<Record<string, number>> {
  const out: Record<string, number> = { newsletterQueued: 0, newsletterSent: 0 };
  const config = await getCommunityConfig(db);
  const ist = utcToIstParts(now);
  if (config.digestEnabled && ist.day === config.digestDay && ist.hour >= 9) {
    const periodKey = istMonthKey(now);
    const exists = await db.newsletterIssue.findUnique({ where: { kind_periodKey: { kind: "DIGEST", periodKey } }, select: { id: true } });
    if (!exists) {
      const { since, until } = await digestWindow(db, now);
      const content = await buildDigestContent(db, since, until);
      const empty = !content.articles.length && !content.questions.length;
      const branding = await getPlatformBranding(db).catch(() => ({ platformName: DEFAULT_PLATFORM_NAME }));
      await db.newsletterIssue
        .create({
          data: {
            kind: "DIGEST",
            periodKey,
            subject: `${branding.platformName} health digest: ${monthLabel(periodKey)}`,
            status: empty ? "SKIPPED" : "QUEUED",
            createdAt: now,
            ...(empty ? { finishedAt: now } : {}),
          },
        })
        .then(() => {
          if (!empty) out.newsletterQueued = 1;
        })
        .catch(() => undefined);
    }
  }
  out.newsletterSent = await sendQueuedNewsletter(db, now, email, secret);
  return out;
}

/** Send the next batch of the oldest queued issue. Returns emails sent. */
export async function sendQueuedNewsletter(
  db: PrismaClient,
  now = new Date(),
  email: EmailProvider = getEmailProvider(),
  secret?: string,
): Promise<number> {
  const issue = await db.newsletterIssue.findFirst({
    where: { status: { in: ["QUEUED", "SENDING"] } },
    orderBy: { createdAt: "asc" },
  });
  if (!issue) return 0;
  const key = secret ?? newsletterSecret();
  if (issue.status === "QUEUED") {
    const claimed = await db.newsletterIssue.updateMany({
      where: { id: issue.id, status: "QUEUED" },
      data: { status: "SENDING", startedAt: now },
    });
    if (!claimed.count) return 0;
  }
  const branding = await getPlatformBranding(db).catch(() => ({ platformName: DEFAULT_PLATFORM_NAME }));
  const audience = issue.kind === "DIGEST" ? { digest: true } : { productUpdates: true };
  const batch = await db.newsletterSubscriber.findMany({
    where: { status: "ACTIVE", ...audience, ...(issue.cursor ? { id: { gt: issue.cursor } } : {}) },
    orderBy: { id: "asc" },
    take: SEND_BATCH,
    select: { id: true, email: true },
  });
  let content: DigestContent | null = null;
  if (issue.kind === "DIGEST") {
    const { since, until } = await digestWindow(db, issue.createdAt, issue.id);
    content = await buildDigestContent(db, since, until);
  }
  let sent = 0;
  for (const sub of batch) {
    const links = unsubscribeLinks(sub, key);
    const msg =
      issue.kind === "DIGEST"
        ? digestEmail({ platformName: branding.platformName, periodKey: issue.periodKey, content: content!, unsubscribeUrl: links.pageUrl })
        : productUpdateEmail({ platformName: branding.platformName, subject: issue.subject, body: issue.body ?? "", unsubscribeUrl: links.pageUrl });
    const ok = await email
      .send({ to: sub.email, ...msg, headers: listUnsubscribeHeaders(links.oneClickUrl) })
      .then(() => true)
      .catch(() => false);
    if (ok) sent += 1;
  }
  const done = batch.length < SEND_BATCH;
  await db.newsletterIssue.update({
    where: { id: issue.id },
    data: {
      cursor: batch.length ? batch[batch.length - 1]!.id : issue.cursor,
      recipientCount: { increment: sent },
      ...(done ? { status: "SENT", finishedAt: now } : {}),
    },
  });
  return sent;
}
