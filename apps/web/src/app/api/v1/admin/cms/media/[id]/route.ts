import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { cmsMediaUsage, deleteCmsMedia, updateCmsMedia } from "@docbook/business-logic";
import { jsonError, requireAuthedUser, requireSessionUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };
type Ctx = { params: Promise<{ id: string }> };

/** Where an image is used. */
export async function GET(_request: Request, { params }: Ctx) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  try {
    const media = await prisma.cmsMedia.findUnique({ where: { id } });
    if (!media) return Response.json({ code: "NOT_FOUND", message: "Image not found." }, { status: 404, headers: noStore });
    return Response.json({ media, usage: await cmsMediaUsage(prisma, media.url) }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Change alt text or folder. */
export async function PATCH(request: Request, { params }: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const media = await updateCmsMedia(prisma, {
      id,
      alt: typeof body?.alt === "string" ? body.alt : undefined,
      folder: typeof body?.folder === "string" ? body.folder : undefined,
    });
    return Response.json({ media }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

/** Delete an image that no page uses. */
export async function DELETE(_request: Request, { params }: Ctx) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  try {
    await deleteCmsMedia(prisma, { id, actorId: authz.userId });
    return new Response(null, { status: 204, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
