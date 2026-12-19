import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createPreviewToken,
  deleteBuilderPage,
  getBuilderPage,
  publishBuilderPage,
  restorePageRevision,
  saveBuilderDraft,
  saveBuilderPageSettings,
  saveManualRevision,
  scheduleBuilderPublish,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser, requireSessionUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ slug: string }> };
const noStore = { "cache-control": "private, no-store" };
const MAX_BODY = 1_500_000;

function bad(message: string, status = 400) {
  return Response.json({ code: "VALIDATION_ERROR", message }, { status, headers: noStore });
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text().catch(() => "");
  if (!text || text.length > MAX_BODY) return null;
  try {
    const v = JSON.parse(text) as unknown;
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const s = (v: unknown) => (typeof v === "string" ? v : undefined);

export async function GET(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await context.params;
  try {
    return Response.json(await getBuilderPage(prisma, slug), { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Save the draft (autosave). */
export async function PUT(request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await context.params;
  const body = await readBody(request);
  if (!body || typeof body.doc !== "object") return bad("The page could not be read. Try again.");
  try {
    const state = await saveBuilderDraft(prisma, {
      slug,
      doc: body.doc,
      actorId: authz.userId,
      expectedUpdatedAt: s(body.expectedUpdatedAt) ?? null,
    });
    return Response.json(state, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Publish, schedule, snapshot, restore, page settings or preview link. */
export async function POST(request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await context.params;
  const body = await readBody(request);
  if (!body) return bad("Request could not be read.");
  const actorId = authz.userId;
  try {
    switch (body.action) {
      case "publish":
        return Response.json(await publishBuilderPage(prisma, { slug, actorId, note: s(body.note) }), { headers: noStore });
      case "schedule":
        return Response.json(
          await scheduleBuilderPublish(prisma, { slug, actorId, at: s(body.at) ?? null }),
          { headers: noStore },
        );
      case "snapshot":
        return Response.json(
          { revisions: await saveManualRevision(prisma, { slug, actorId, note: s(body.note) }) },
          { headers: noStore },
        );
      case "restore": {
        const revisionId = s(body.revisionId);
        if (!revisionId) return bad("Choose a version to restore.");
        return Response.json(await restorePageRevision(prisma, { slug, revisionId, actorId }), { headers: noStore });
      }
      case "settings":
        return Response.json(
          await saveBuilderPageSettings(prisma, {
            slug,
            actorId,
            title: s(body.title),
            seoTitle: body.seoTitle === null ? null : s(body.seoTitle),
            seoDescription: body.seoDescription === null ? null : s(body.seoDescription),
            ogImageUrl: body.ogImageUrl === null ? null : s(body.ogImageUrl),
          }),
          { headers: noStore },
        );
      case "previewLink": {
        const secret = process.env.BETTER_AUTH_SECRET;
        if (!secret) return bad("Preview links are not configured on this server.", 500);
        await getBuilderPage(prisma, slug); // 404 for unknown pages
        const token = createPreviewToken(slug, secret);
        return Response.json({ url: `/cms-preview/${encodeURIComponent(slug)}?token=${token}` }, { headers: noStore });
      }
      default:
        return bad("Unknown action.");
    }
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, context: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await context.params;
  try {
    await deleteBuilderPage(prisma, { slug, actorId: authz.userId });
    return new Response(null, { status: 204, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
