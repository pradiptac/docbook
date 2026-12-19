import { permanentRedirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { resolveSlugRedirect, type SlugKind } from "@docbook/business-logic";

/** Page helper: if `slug` is an old address, permanently redirect to the new one. */
export async function followOldSlug(kind: SlugKind, slug: string, to: (current: string) => string) {
  const current = await resolveSlugRedirect(prisma, kind, slug).catch(() => null);
  if (current) permanentRedirect(to(current));
}

/** API helper: a 308 to the same path with the current slug, or null. */
export async function oldSlugResponse(request: Request, kind: SlugKind, slug: string): Promise<Response | null> {
  const current = await resolveSlugRedirect(prisma, kind, slug).catch(() => null);
  if (!current) return null;
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(`/${encodeURIComponent(slug)}`, `/${encodeURIComponent(current)}`);
  return Response.redirect(url.toString(), 308);
}
