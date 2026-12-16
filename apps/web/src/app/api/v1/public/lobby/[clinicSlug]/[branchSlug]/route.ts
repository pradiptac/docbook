import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getPublicBranchLobby } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ clinicSlug: string; branchSlug: string }> },
) {
  await connection();
  const { clinicSlug, branchSlug } = await context.params;
  const date = new URL(request.url).searchParams.get("date") ?? undefined;
  try {
    const data = await getPublicBranchLobby(
      prisma,
      clinicSlug,
      branchSlug,
      date,
    );
    return Response.json(data, {
      // Short TTL — lobby client polls ~10s; avoid long CDN caches.
      headers: { "cache-control": "public, max-age=5, stale-while-revalidate=10" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
