import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  changePublicSlug,
  checkSlugAvailability,
  getDoctorByUserId,
  getOwnedClinic,
  nextSlugChangeAt,
  type SlugKind,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser, requireSessionUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** The signed-in doctor's profile, or the clinic they own. */
async function ownEntity(kind: SlugKind, userId: string) {
  if (kind === "doctor") {
    const d = await getDoctorByUserId(prisma, userId);
    if (!d) return null;
    const city = d.locations?.[0]?.city ?? null;
    const spec = d.specialities?.[0]?.speciality?.slug ?? null;
    return { id: d.id, slug: d.slug, changedAt: d.slugChangedAt, hints: [spec, city].filter(Boolean) as string[] };
  }
  const c = await getOwnedClinic(prisma, userId);
  if (!c) return null;
  const city = c.branches?.find((b) => b.isPrimary)?.city ?? c.branches?.[0]?.city ?? null;
  return { id: c.id, slug: c.slug, changedAt: c.slugChangedAt, hints: [city].filter(Boolean) as string[] };
}

function kindOf(v: unknown): SlugKind | null {
  return v === "doctor" || v === "clinic" ? v : null;
}

/** Current address, when it can next change, and (with ?slug=) whether a new one is free. */
export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser();
  if (authz instanceof Response) return authz;
  const url = new URL(request.url);
  const kind = kindOf(url.searchParams.get("kind"));
  if (!kind) return Response.json({ code: "VALIDATION_ERROR", message: "kind is doctor or clinic." }, { status: 400, headers: noStore });
  try {
    const me = await ownEntity(kind, authz.userId);
    if (!me) return Response.json({ code: "NOT_FOUND", message: "No profile to edit." }, { status: 404, headers: noStore });
    const slug = url.searchParams.get("slug");
    const check =
      slug != null
        ? await checkSlugAvailability(prisma, { kind, slug, selfId: me.id, currentSlug: me.slug, hints: me.hints })
        : null;
    return Response.json(
      { slug: me.slug, nextChangeAt: nextSlugChangeAt(me.changedAt)?.toISOString() ?? null, check },
      { headers: noStore },
    );
  } catch (error) {
    return jsonError(error);
  }
}

/** Change the public address. Old links redirect to the new one. */
export async function PUT(request: Request) {
  await connection();
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = kindOf(body?.kind);
  if (!kind || typeof body?.slug !== "string") {
    return Response.json({ code: "VALIDATION_ERROR", message: "Send kind and slug." }, { status: 400, headers: noStore });
  }
  try {
    const me = await ownEntity(kind, authz.userId);
    if (!me) return Response.json({ code: "NOT_FOUND", message: "No profile to edit." }, { status: 404, headers: noStore });
    const result = await changePublicSlug(prisma, { kind, entityId: me.id, slug: body.slug, actorId: authz.userId });
    return Response.json(
      { slug: result.slug, previous: result.previous, nextChangeAt: result.nextChangeAt?.toISOString() ?? null },
      { headers: noStore },
    );
  } catch (error) {
    return jsonError(error);
  }
}
