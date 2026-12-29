import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";
import { searchRows, sortRows } from "./filter-rows";

const rows = [
  { id: "a", cells: { name: { v: "Asha Rao" }, city: { v: "Pune" }, fee: { v: 500 } } },
  { id: "b", cells: { name: { v: "Vihaan" }, city: { v: "Kolkata" }, fee: { v: 90 } }, keywords: "cardiology" },
  { id: "c", cells: { name: { v: "Meera Rao" }, city: { v: null }, fee: { v: null } } },
];
const ids = (r: Array<{ id: string }>) => r.map((x) => x.id).join("");

describe("data list", () => {
  it("finds rows that hold every word, in any field", () => {
    expect(ids(searchRows(rows, "rao pune"))).toBe("a");
    expect(ids(searchRows(rows, "RAO"))).toBe("ac");
    expect(ids(searchRows(rows, "cardio"))).toBe("b");
    expect(ids(searchRows(rows, "  "))).toBe("abc");
  });

  it("sorts numbers as numbers and keeps empty ones last", () => {
    expect(ids(sortRows(rows, "fee", "asc"))).toBe("bac");
    expect(ids(sortRows(rows, "fee", "desc"))).toBe("abc");
  });

  it("exports text safely", () => {
    const csv = toCsv(
      ["Name", "Note"],
      [
        ['A "B"', "=HYPERLINK(1)"],
        ["+91 98300 11111", -5],
      ],
    );
    expect(csv).toContain(`"A ""B""","'=HYPERLINK(1)"`);
    expect(csv).toContain(`"+91 98300 11111",-5`);
  });
});
