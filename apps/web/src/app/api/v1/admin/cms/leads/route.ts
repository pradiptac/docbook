import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listCmsLeads } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const noStore = { "cache-control": "private, no-store" };

function csvCell(v: unknown) {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  // Spreadsheet formula injection guard.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Enquiries from landing page lead forms. `?format=csv` downloads them. */
export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const url = new URL(request.url);
  const csv = url.searchParams.get("format") === "csv";
  try {
    const leads = await listCmsLeads(prisma, { status: url.searchParams.get("status"), take: csv ? 5000 : 200 });
    if (csv) {
      const cols = ["createdAt", "status", "audience", "name", "phone", "email", "city", "message", "pageSlug"] as const;
      const lines = [cols.join(","), ...leads.map((l) => cols.map((c) => csvCell(l[c])).join(","))];
      return new Response(lines.join("\r\n"), {
        headers: {
          ...noStore,
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }
    return Response.json({ leads }, { headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
