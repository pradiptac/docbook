import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  analyticsToCsv,
  getClinicAnalytics,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser([
    "CLINIC_OWNER",
    "CLINIC_STAFF",
    "SUPER_ADMIN",
  ]);
  if (authed instanceof Response) return authed;
  try {
    const data = await getClinicAnalytics(prisma, authed.userId);
    const format = new URL(request.url).searchParams.get("format");
    if (format === "csv") {
      return new Response(analyticsToCsv("clinic", data), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": 'attachment; filename="clinic-analytics.csv"',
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