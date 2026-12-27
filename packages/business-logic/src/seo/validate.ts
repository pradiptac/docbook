/** SEO setting checks, kept free of imports so the settings service can use them. */

export const lines = (v: string | null | undefined) =>
  (v ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

/**
 * Reads "Q: …" / "A: …" pairs (a blank line between pairs is optional).
 * Lines that follow an "A:" line continue that answer.
 */
export function parseFaq(text: string | null | undefined): Array<{ question: string; answer: string }> {
  const out: Array<{ question: string; answer: string }> = [];
  let q: string | null = null;
  let a: string[] = [];
  const flush = () => {
    if (q && a.length) out.push({ question: q, answer: a.join(" ").trim() });
    q = null;
    a = [];
  };
  for (const raw of (text ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const qm = /^q\s*[:.)-]\s*(.+)$/i.exec(line);
    const am = /^a\s*[:.)-]\s*(.+)$/i.exec(line);
    if (qm) {
      flush();
      q = qm[1]!.trim();
    } else if (am && q) {
      a.push(am[1]!.trim());
    } else if (q && a.length) {
      a.push(line);
    }
  }
  flush();
  return out.slice(0, 20);
}

export const PATH = /^\/[A-Za-z0-9/_\-.*$?=&]*$/;
export const URLISH = /^https:\/\/[^\s]+$/;

/** Validation for Admin → Settings (null = fine). */
export function validateSeoSetting(key: string, v: string): string | null {
  switch (key) {
    case "seo.title_template":
      return v.includes("%s") && v.length <= 80 ? null : "Include %s where the page title goes, for example: %s · DoctorX";
    case "seo.default_description":
      return v.length >= 50 && v.length <= 170 ? null : "Aim for 50 to 170 characters: search results cut longer text.";
    case "seo.keywords":
      return v.length <= 400 ? null : "Keep keywords under 400 characters.";
    case "seo.twitter_handle":
      return /^@?[A-Za-z0-9_]{1,15}$/.test(v) ? null : "Use the X (Twitter) handle, for example @yourhandle.";
    case "seo.google_verification":
    case "seo.bing_verification":
    case "seo.yandex_verification":
      return /^[A-Za-z0-9_-]{6,100}$/.test(v) ? null : "Paste only the code from the content=\"…\" part of the verification tag.";
    case "seo.noindex_site":
    case "seo.speakable":
    case "seo.llms_enabled":
      return v === "true" || v === "false" ? null : "Pick on or off.";
    case "seo.extra_disallow":
      return lines(v).every((l) => PATH.test(l)) ? null : "One path per line, each starting with /";
    case "seo.indexnow_key":
      return /^[A-Za-z0-9-]{8,128}$/.test(v) ? null : "Use 8 to 128 letters, digits or dashes.";
    case "seo.org_logo_url":
      return URLISH.test(v) ? null : "Use a full https:// address.";
    case "seo.org_same_as":
      return lines(v).every((l) => URLISH.test(l)) ? null : "One full https:// profile address per line.";
    case "seo.org_email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "Use a valid email address.";
    case "seo.org_phone":
      return /^\+?[0-9 ()-]{7,20}$/.test(v) ? null : "Use a phone number, for example +91 80 1234 5678.";
    case "seo.home_faq":
      return parseFaq(v).length ? null : "Write pairs of lines: Q: the question, then A: the answer.";
    case "seo.ai_crawlers":
      return v === "allow" || v === "search_only" || v === "block" ? null : "Pick one of the options.";
    case "seo.llms_summary":
      return v.length <= 2000 ? null : "Keep the summary under 2,000 characters.";
    default:
      return v.length <= 2000 ? null : "Too long.";
  }
}

