import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@docbook/database";
import { getSystemSetting, upsertSystemSetting } from "../settings/service";
import { PATH, URLISH, lines, parseFaq } from "./validate";

export { parseFaq, validateSeoSetting } from "./validate";

/**
 * SEO (search engines), AEO (answer engines: featured snippets, voice,
 * "People also ask") and GEO (generative engines: ChatGPT, Claude,
 * Perplexity, Google AI answers) settings, edited in Admin → Settings →
 * SEO, AEO and GEO.
 */
export const SEO_KEYS = [
  // SEO
  "seo.title_template",
  "seo.default_description",
  "seo.keywords",
  "seo.twitter_handle",
  "seo.google_verification",
  "seo.bing_verification",
  "seo.yandex_verification",
  "seo.noindex_site",
  "seo.extra_disallow",
  "seo.indexnow_key",
  // Entity (who we are) — read by search and AI engines alike
  "seo.org_legal_name",
  "seo.org_logo_url",
  "seo.org_same_as",
  "seo.org_phone",
  "seo.org_email",
  "seo.org_address",
  // AEO
  "seo.home_faq",
  "seo.speakable",
  "seo.medical_review_note",
  // GEO
  "seo.ai_crawlers",
  "seo.llms_enabled",
  "seo.llms_summary",
] as const;
export type SeoKey = (typeof SEO_KEYS)[number];

export type AiCrawlerPolicy = "allow" | "search_only" | "block";

export type SeoConfig = {
  titleTemplate: string | null;
  defaultDescription: string | null;
  keywords: string[];
  twitterHandle: string | null;
  verification: { google: string | null; bing: string | null; yandex: string | null };
  noindexSite: boolean;
  extraDisallow: string[];
  indexNowKey: string | null;
  org: {
    legalName: string | null;
    logoUrl: string | null;
    sameAs: string[];
    phone: string | null;
    email: string | null;
    address: string | null;
  };
  homeFaq: Array<{ question: string; answer: string }>;
  speakable: boolean;
  medicalReviewNote: string | null;
  aiCrawlers: AiCrawlerPolicy;
  llmsEnabled: boolean;
  llmsSummary: string | null;
};

export async function getSeoConfig(db: PrismaClient): Promise<SeoConfig> {
  const entries = await Promise.all(SEO_KEYS.map(async (k) => [k, (await getSystemSetting(db, k)).value?.trim() || null] as const));
  const v = Object.fromEntries(entries) as Record<SeoKey, string | null>;
  const ai = v["seo.ai_crawlers"];
  return {
    titleTemplate: v["seo.title_template"]?.includes("%s") ? v["seo.title_template"] : null,
    defaultDescription: v["seo.default_description"],
    keywords: (v["seo.keywords"] ?? "").split(",").map((k) => k.trim()).filter(Boolean).slice(0, 30),
    twitterHandle: v["seo.twitter_handle"] ? `@${v["seo.twitter_handle"].replace(/^@/, "")}` : null,
    verification: {
      google: v["seo.google_verification"],
      bing: v["seo.bing_verification"],
      yandex: v["seo.yandex_verification"],
    },
    noindexSite: v["seo.noindex_site"] === "true",
    extraDisallow: lines(v["seo.extra_disallow"]).filter((l) => PATH.test(l)),
    indexNowKey: v["seo.indexnow_key"],
    org: {
      legalName: v["seo.org_legal_name"],
      logoUrl: v["seo.org_logo_url"],
      sameAs: lines(v["seo.org_same_as"]).filter((l) => URLISH.test(l)),
      phone: v["seo.org_phone"],
      email: v["seo.org_email"],
      address: v["seo.org_address"],
    },
    homeFaq: parseFaq(v["seo.home_faq"]),
    speakable: v["seo.speakable"] !== "false",
    medicalReviewNote: v["seo.medical_review_note"],
    aiCrawlers: ai === "search_only" || ai === "block" ? ai : "allow",
    llmsEnabled: v["seo.llms_enabled"] !== "false",
    llmsSummary: v["seo.llms_summary"],
  };
}

/** Returns the IndexNow key, creating and saving one the first time. */
export async function ensureIndexNowKey(db: PrismaClient, actorUserId: string): Promise<string> {
  const current = (await getSystemSetting(db, "seo.indexnow_key")).value?.trim();
  if (current && /^[A-Za-z0-9-]{8,128}$/.test(current)) return current;
  const key = randomBytes(16).toString("hex");
  await upsertSystemSetting(db, { category: "seo", key: "seo.indexnow_key", value: key, actorId: actorUserId });
  return key;
}

// ── AI crawlers (GEO) ───────────────────────────────────────────────────

/** Bots that fetch pages to answer a person's question or to cite a source. */
export const AI_ANSWER_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "DuckAssistBot",
  "MistralAI-User",
] as const;

/** Bots that collect pages to train models. */
export const AI_TRAINING_BOTS = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Bytespider",
  "meta-externalagent",
  "Amazonbot",
  "cohere-ai",
] as const;

export type RobotsRule = { userAgent: string | string[]; allow?: string[]; disallow?: string[] };

/**
 * robots.txt groups for AI crawlers. "allow": every bot may read public
 * pages (best for being cited). "search_only": answer and citation bots may,
 * training bots may not. "block": none may.
 */
export function aiCrawlerRules(policy: AiCrawlerPolicy, privatePaths: string[]): RobotsRule[] {
  const all = [...AI_ANSWER_BOTS, ...AI_TRAINING_BOTS];
  if (policy === "block") return [{ userAgent: all, disallow: ["/"] }];
  if (policy === "search_only") {
    return [
      { userAgent: [...AI_ANSWER_BOTS], allow: ["/", "/llms.txt", "/llms-full.txt"], disallow: privatePaths },
      { userAgent: [...AI_TRAINING_BOTS], disallow: ["/"] },
    ];
  }
  return [{ userAgent: all, allow: ["/", "/llms.txt", "/llms-full.txt"], disallow: privatePaths }];
}

// ── llms.txt (GEO) ──────────────────────────────────────────────────────

export type LlmsInput = {
  name: string;
  baseUrl: string;
  summary: string | null;
  tagline: string | null;
  faq: Array<{ question: string; answer: string }>;
  specialities: Array<{ name: string; slug: string; description?: string | null }>;
  cities: Array<{ name: string; path: string }>;
  articles: Array<{ title: string; slug: string; excerpt?: string | null }>;
  questions: Array<{ title: string; slug: string }>;
  contact: { email: string | null; phone: string | null };
  full?: boolean;
};

const md = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * /llms.txt (and the longer /llms-full.txt): a plain Markdown map of the site
 * for AI assistants, following the llmstxt.org layout — a title, a short
 * summary, then sections of links with one-line notes.
 */
export function buildLlmsTxt(i: LlmsInput): string {
  const u = (p: string) => `${i.baseUrl}${p}`;
  const out: string[] = [];
  out.push(`# ${i.name}`, "");
  out.push(`> ${md(i.summary || i.tagline || `${i.name} helps people in India find approved doctors and clinics, see real availability and book a visit. Patients use it for free.`)}`, "");
  out.push(
    "Facts for assistants:",
    `- Doctors and clinics on ${i.name} are checked before they appear (registration and documents).`,
    "- Patients can book in-clinic or video visits, see fees before booking, and get reminders.",
    `- ${i.name} does not give medical advice or diagnoses. In an emergency, call 112 or go to the nearest hospital.`,
    "",
  );
  out.push("## Main pages", "");
  out.push(
    `- [Find a doctor](${u("/search")}): search by speciality, symptom, doctor name, city or PIN code`,
    `- [Specialities](${u("/specialities")}): every medical speciality with doctors listed`,
    `- [Find by health problem](${u("/find-by-problem")}): from a symptom to the right specialist`,
    `- [Cities](${u("/cities")}): doctors and clinics by city`,
    `- [Health library](${u("/health")}): articles written by doctors`,
    `- [Ask a doctor](${u("/questions")}): public health questions answered by doctors`,
    `- [How it works](${u("/how-it-works")}): booking, payments and reminders`,
    `- [For doctors](${u("/for-doctors")}) and [for clinics](${u("/for-clinics")}): joining as a provider`,
    "",
  );
  const specs = i.full ? i.specialities : i.specialities.slice(0, 25);
  if (specs.length) {
    out.push("## Specialities", "");
    for (const s of specs) out.push(`- [${md(s.name)}](${u(`/specialities/${s.slug}`)})${s.description ? `: ${md(s.description).slice(0, 160)}` : ""}`);
    out.push("");
  }
  const cities = i.full ? i.cities : i.cities.slice(0, 25);
  if (cities.length) {
    out.push("## Cities", "");
    for (const c of cities) out.push(`- [Doctors in ${md(c.name)}](${u(c.path)})`);
    out.push("");
  }
  const arts = i.full ? i.articles : i.articles.slice(0, 15);
  if (arts.length) {
    out.push("## Health library", "");
    for (const a of arts) out.push(`- [${md(a.title)}](${u(`/health/${a.slug}`)})${a.excerpt ? `: ${md(a.excerpt).slice(0, 180)}` : ""}`);
    out.push("");
  }
  const qs = i.full ? i.questions : i.questions.slice(0, 15);
  if (qs.length) {
    out.push("## Questions answered by doctors", "");
    for (const q of qs) out.push(`- [${md(q.title)}](${u(`/questions/${q.slug}`)})`);
    out.push("");
  }
  if (i.faq.length) {
    out.push("## Common questions", "");
    for (const f of i.faq) out.push(`### ${md(f.question)}`, "", md(f.answer), "");
  }
  out.push("## Optional", "");
  out.push(`- [Sitemap](${u("/sitemap.xml")})`);
  if (!i.full) out.push(`- [Full version of this file](${u("/llms-full.txt")}): every speciality, city, article and answered question`);
  if (i.contact.email) out.push(`- Contact: ${i.contact.email}`);
  if (i.contact.phone) out.push(`- Phone: ${i.contact.phone}`);
  out.push("");
  return out.join("\n");
}
