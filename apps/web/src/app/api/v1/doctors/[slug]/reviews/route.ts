import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listDoctorReviews, toReviewDto } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  await connection();
  const { slug } = await ctx.params;
  try {
    const data = await listDoctorReviews(prisma, slug);
    return Response.json(
      {
        averageRating: data.averageRating,
        count: data.count,
        results: data.results.map(toReviewDto),
      },
      { headers: { "cache-control": "public, s-maxage=60" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
