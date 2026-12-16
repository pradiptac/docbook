type SeriesDay = { date: string; count: number };

function escapeCsv(value: string | number | null | undefined): string {
  if (value == null) return "";
  const s = String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function rowsToCsv(
  headers: string[],
  rows: Array<Array<string | number | null>>,
) {
  const lines = [headers.map(escapeCsv).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsv).join(","));
  }
  return `${lines.join("\n")}\n`;
}

/** Flatten analytics JSON into a simple CSV for download. */
export function analyticsToCsv(
  kind: "doctor" | "clinic" | "platform",
  data: Record<string, unknown>,
): string {
  const chunks: string[] = [];
  chunks.push(`# Docbook ${kind} analytics export`);
  chunks.push(`# generated,${new Date().toISOString()}`);

  const series = data.series as
    | {
        days?: SeriesDay[];
        byStatus?: Record<string, number>;
        total?: number;
      }
    | undefined;

  const days = series?.days ?? [];
  if (days.length) {
    chunks.push(
      rowsToCsv(
        ["date", "bookings"],
        days.map((d) => [d.date, d.count]),
      ).trimEnd(),
    );
  }

  const byStatus = series?.byStatus ?? {};
  const statusRows = Object.entries(byStatus);
  if (statusRows.length) {
    chunks.push(
      rowsToCsv(
        ["status", "count"],
        statusRows.map(([status, count]) => [status, count]),
      ).trimEnd(),
    );
  }

  const byBranch = data.byBranch as
    | Array<{ id?: string; branchId?: string; name: string; count: number }>
    | undefined;
  if (byBranch?.length) {
    chunks.push(
      rowsToCsv(
        ["branchId", "branch", "count"],
        byBranch.map((b) => [b.id ?? b.branchId ?? "", b.name, b.count]),
      ).trimEnd(),
    );
  }

  const topSpecialities = data.topSpecialities as
    | Array<{ name: string; count: number }>
    | undefined;
  if (topSpecialities?.length) {
    chunks.push(
      rowsToCsv(
        ["speciality", "count"],
        topSpecialities.map((s) => [s.name, s.count]),
      ).trimEnd(),
    );
  }

  const payments = data.payments as
    | Array<{ status: string; count: number; amountPaise: number }>
    | undefined;
  if (payments?.length) {
    chunks.push(
      rowsToCsv(
        ["paymentStatus", "count", "amountPaise"],
        payments.map((p) => [p.status, p.count, p.amountPaise]),
      ).trimEnd(),
    );
  }

  const walkIns = data.walkInsLast14Days ?? data.walkIns;
  if (typeof walkIns === "number") {
    chunks.push(
      rowsToCsv(["metric", "value"], [["walkInsLast14Days", walkIns]]).trimEnd(),
    );
  }

  if (typeof series?.total === "number") {
    chunks.push(
      rowsToCsv(["metric", "value"], [["total", series.total]]).trimEnd(),
    );
  }

  return `${chunks.join("\n\n")}\n`;
}
