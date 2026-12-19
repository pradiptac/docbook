import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { createSharedSection, listSharedSections } from "@docbook/business-logic";
import { jsonError, requireAuthedUser, requireSessionUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Shared blocks: sections reused on many pages; publishing one page updates the block everywhere. */
export async function GET() {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    return Response.json({ blocks: await listSharedSections(prisma) }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const block = await createSharedSection(prisma, {
      name: typeof body?.name === "string" ? body.name : "",
      section: body?.section,
      actorId: authz.userId,
    });
    return Response.json(block, { status: 201, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
