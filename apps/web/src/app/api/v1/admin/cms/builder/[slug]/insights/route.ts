import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getCmsInsights } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

/** Section views, clicks and A/B results for the builder's Insights panel. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { slug } = await params;
  const days = Number(new URL(request.url).searchParams.get("days")) || 30;
  try {
    const data = await getCmsInsights(prisma, slug, days);
    return Response.json(data, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
