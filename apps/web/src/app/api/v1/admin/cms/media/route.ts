import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listCmsMedia } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

/** Media library: images uploaded for CMS pages, newest first. */
export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const url = new URL(request.url);
  try {
    const data = await listCmsMedia(prisma, {
      folder: url.searchParams.get("folder"),
      q: url.searchParams.get("q"),
      cursor: url.searchParams.get("cursor"),
      take: Number(url.searchParams.get("take")) || undefined,
    });
    return Response.json(data, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
