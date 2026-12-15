import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  analyticsToCsv,
  getPlatformAnalytics,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const data = await getPlatformAnalytics(prisma);
    const format = new URL(request.url).searchParams.get("format");
    if (format === "csv") {
      return new Response(analyticsToCsv("platform", data), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition":
            'attachment; filename="platform-analytics.csv"',
          "cache-control": "private, no-store",
        },
      });
    }
    return Response.json(data, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
