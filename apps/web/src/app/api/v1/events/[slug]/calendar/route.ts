import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { healthEventCalendar } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

/** Public (Plan K1): "Add to calendar" for an event, one entry per session. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  await connection();
  const { slug } = await params;
  try {
    const file = await healthEventCalendar(prisma, slug);
    return new Response(file.body, {
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": `attachment; filename="${file.fileName}"`,
        "cache-control": "public, max-age=300",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
