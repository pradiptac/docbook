import type { DataListRow } from "./data-list";

const plain = (v: unknown) => (v == null ? "" : String(v).toLocaleLowerCase("en-IN"));

/** Rows that hold every word typed, in any field. */
export function searchRows(rows: DataListRow[], query: string): DataListRow[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return rows;
  return rows.filter((r) => {
    const text = `${Object.values(r.cells)
      .map((c) => plain(c.v))
      .join(" ")} ${plain(r.keywords)}`;
    return words.every((w) => text.includes(w));
  });
}

/** Sorted by one column; empty values always last. */
export function sortRows(rows: DataListRow[], column: string | null, dir: "asc" | "desc"): DataListRow[] {
  if (!column) return rows;
  const sign = dir === "asc" ? 1 : -1;
  const key = (r: DataListRow) => r.cells[column]?.sort ?? r.cells[column]?.v ?? null;
  return [...rows].sort((a, b) => {
    const x = key(a);
    const y = key(b);
    if (x == null || x === "") return y == null || y === "" ? 0 : 1;
    if (y == null || y === "") return -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * sign;
    return String(x).localeCompare(String(y), "en-IN", { numeric: true, sensitivity: "base" }) * sign;
  });
}
