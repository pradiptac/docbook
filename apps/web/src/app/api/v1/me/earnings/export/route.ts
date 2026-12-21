import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { doctorEarnings } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { parseDateRange } from "@/lib/date-range";

const cell = (v: string | number | null) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s;
};

/** Payments in the chosen period (`range`, or `from`/`to`) as CSV for the doctor's accountant. */
export async function GET(request: Request) {
  await connection();
  const authz = await requireSessionUser(["DOCTOR", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  try {
    const range = parseDateRange(Object.fromEntries(new URL(request.url).searchParams), "last-12");
    const e = await doctorEarnings(prisma, authz.userId, 12, new Date(), range);
    const lines = [
      ["Paid at", "Patient", "Visit", "Status", "Amount (INR)", "Platform fee (INR)", "Refunded (INR)", "Invoice"].join(","),
      ...e.payments.map((p) =>
        [
          p.at.slice(0, 16).replace("T", " "),
          p.patient,
          p.visitAt ? p.visitAt.slice(0, 10) : "",
          p.status,
          (p.amountPaise / 100).toFixed(2),
          (p.feePaise / 100).toFixed(2),
          (p.refundedPaise / 100).toFixed(2),
          p.invoiceNumber ?? "",
        ]
          .map(cell)
          .join(","),
      ),
    ];
    return new Response(lines.join("\n"), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="earnings-${range.fromDay}-to-${range.toDay}.csv"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
