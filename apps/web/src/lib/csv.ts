export type CsvValue = string | number | null | undefined;

/** Text that a spreadsheet would run as a formula gets a leading quote mark. */
function cell(value: CsvValue): string {
  if (value == null) return "";
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) && !/^[+-]?[\d\s().,]+$/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** CSV with a byte order mark, so Excel reads Indian scripts and the rupee sign. */
export function toCsv(headers: string[], rows: CsvValue[][]): string {
  return `\uFEFF${[headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}`;
}

export function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
