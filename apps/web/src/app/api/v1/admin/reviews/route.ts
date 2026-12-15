import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listAdminReviews,
  toClinicReviewDto,
  toReviewDto,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  const flaggedOnly =
    new URL(request.url).searchParams.get("flagged") === "1";
  try {
    const rows = await listAdminReviews(prisma, { flaggedOnly });
    return Response.json(
      {
        results: rows.map((item) =>
          item.kind === "clinic"
            ? toClinicReviewDto(item.row)
            : toReviewDto(item.row),
        ),
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
