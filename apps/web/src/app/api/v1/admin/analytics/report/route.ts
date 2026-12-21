import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getAnalyticsReport, type AnalyticsReport } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One flat sheet: section, item, value. Opens in any spreadsheet. */
function toCsv(r: AnalyticsReport): string {
  const rows: Array<[string, string, string | number]> = [];
  for (const [k, v] of Object.entries(r.totals)) rows.push(["totals", k, v]);
  for (const d of r.series) {
    rows.push(["daily visitors", d.date, d.visitors]);
    rows.push(["daily page views", d.date, d.views]);
    rows.push(["daily bookings", d.date, d.bookings]);
  }
  const lists: Array<[string, Array<{ key: string; count: number }>]> = [
    ["pages", r.pages],
    ["landing pages", r.landing],
    ["referrers", r.referrers],
    ["campaigns", r.campaigns],
    ["devices", r.devices],
    ["browsers", r.browsers],
    ["systems", r.os],
    ["cities", r.cities],
    ["languages", r.locales],
    ["searches", r.topSearches],
    ["searches with no results", r.zeroSearches],
    ["funnel", r.funnel],
    ["events", r.events],
    ["bookings by type", r.bookings.byModality],
    ["bookings by source", r.bookings.bySource],
    ["most booked doctors", r.bookings.topDoctors],
  ];
  for (const [name, items] of lists) for (const it of items) rows.push([name, it.key, it.count]);
  for (const x of r.revenue) rows.push(["revenue (rupees)", x.key, Math.round(x.amountPaise / 100)]);
  return ["section,item,value", ...rows.map((row) => row.map(cell).join(","))].join("\n");
}

/** Admin → Analytics report for the last `days` days (7–365). `format=csv` downloads it. */
export async function GET(request: Request) {
  await connection();
  const authed = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authed instanceof Response) return authed;
  try {
    const url = new URL(request.url);
    const days = Math.min(Math.max(Number(url.searchParams.get("days")) || 30, 1), 365);
    const report = await getAnalyticsReport(prisma, days);
    if (url.searchParams.get("format") === "csv") {
      return new Response(toCsv(report), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="docbook-analytics-${report.range.from}-to-${report.range.to}.csv"`,
          "cache-control": "private, no-store",
        },
      });
    }
    return Response.json(report, { headers: { "cache-control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
