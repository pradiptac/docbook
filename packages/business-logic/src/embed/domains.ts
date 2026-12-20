import type { PrismaClient } from "@docbook/database";

export type EmbedKind = "doctor" | "clinic";

/* ---------------- Allowed sites ---------------- */

/** Host names as typed: lower-case, no scheme or path, unique. */
export function normalizeEmbedDomains(list: string[]): string[] {
  const out = new Set<string>();
  for (const raw of list) {
    const v = raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/:?#].*$/, "");
    if (/^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(v)) out.add(v);
  }
  return [...out].slice(0, 20);
}

/**
 * May a page on this origin (or host) frame the widget? "example.com" allows
 * example.com and www.example.com; "*.example.com" allows the apex and every
 * subdomain. Origins must be https (the widget is for live sites).
 */
export function embedOriginAllowed(domains: string[], originOrHost: string | null | undefined): boolean {
  if (!originOrHost) return false;
  let host: string;
  if (originOrHost.includes("://")) {
    try {
      const u = new URL(originOrHost);
      if (u.protocol !== "https:") return false;
      host = u.hostname.toLowerCase();
    } catch {
      return false;
    }
  } else {
    host = originOrHost.toLowerCase().replace(/:\d+$/, "");
  }
  return normalizeEmbedDomains(domains).some((d) => {
    if (d.startsWith("*.")) {
      const base = d.slice(2);
      return host === base || host.endsWith(`.${base}`);
    }
    return host === d || host === `www.${d}`;
  });
}

/**
 * The CSP `frame-ancestors` value for a widget: this site plus the listed
 * https sites. With none listed only Docbook itself may frame it.
 */
export function embedFrameAncestors(domains: string[]): string {
  const sources = ["'self'"];
  for (const d of normalizeEmbedDomains(domains)) {
    if (d.startsWith("*.")) {
      sources.push(`https://${d.slice(2)}`, `https://${d}`);
    } else {
      sources.push(`https://${d}`, `https://www.${d}`);
    }
  }
  return `frame-ancestors ${[...new Set(sources)].join(" ")}`;
}

/** Allowed sites for a widget (an unknown slug has none). */
export async function getEmbedDomains(db: PrismaClient, kind: EmbedKind, slug: string): Promise<string[]> {
  if (kind === "clinic") {
    const c = await db.clinic.findUnique({ where: { slug }, select: { embedDomains: true } });
    return c?.embedDomains ?? [];
  }
  const d = await db.doctorProfile.findUnique({ where: { slug }, select: { embedDomains: true } });
  return d?.embedDomains ?? [];
}
