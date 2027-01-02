/** A cell as Excel and Google Sheets read it; a leading sign would otherwise run as a formula. */
function csvCell(v: string) {
  const safe = /^[=+\-@\t\r]/.test(v) && !/^\+?[\d ]+$/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Header and rows as CSV; the mark at the start makes Excel read Hindi and other scripts correctly. */
export function toCsv(header: string[], rows: string[][]) {
  return `\ufeff${[header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n")}`;
}
