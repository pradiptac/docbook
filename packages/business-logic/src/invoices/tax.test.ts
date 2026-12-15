import { describe, expect, it } from "vitest";
import { buildTaxInclusiveBreakdown } from "./tax";

describe("buildTaxInclusiveBreakdown", () => {
  it("splits CGST/SGST from a tax-inclusive total", () => {
    const result = buildTaxInclusiveBreakdown({
      totalPaise: 11800,
      lineDescription: "Pro plan",
      mode: "cgst_sgst",
      rateBps: 1800,
    });
    expect(result.taxablePaise).toBe(10000);
    expect(result.taxPaise).toBe(1800);
    expect(result.lines.map((l) => l.kind)).toEqual([
      "LINE_ITEM",
      "CGST",
      "SGST",
    ]);
    expect(result.lines[1]!.amountPaise + result.lines[2]!.amountPaise).toBe(
      1800,
    );
  });

  it("uses a single IGST line when configured", () => {
    const result = buildTaxInclusiveBreakdown({
      totalPaise: 11800,
      lineDescription: "Consult fee",
      mode: "igst",
      rateBps: 1800,
    });
    expect(result.lines.map((l) => l.kind)).toEqual(["LINE_ITEM", "IGST"]);
    expect(result.lines[1]!.amountPaise).toBe(1800);
  });

  it("skips tax when mode is none", () => {
    const result = buildTaxInclusiveBreakdown({
      totalPaise: 50000,
      lineDescription: "Exempt consult",
      mode: "none",
    });
    expect(result.taxPaise).toBe(0);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]!.amountPaise).toBe(50000);
  });
});
