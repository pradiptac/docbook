import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listClinicReviews, toClinicReviewDto } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const { slug } = await ctx.params;
  try {
    const data = await listClinicReviews(prisma, slug);
    return Response.json(
      {
        averageRating: data.averageRating,
        count: data.count,
        results: data.results.map(toClinicReviewDto),
      },
      { headers: { "cache-control": "public, max-age=30" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
