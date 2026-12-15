export type GstMode = "cgst_sgst" | "igst" | "none";

export type TaxLineDraft = {
  kind: "LINE_ITEM" | "CGST" | "SGST" | "IGST" | "NOTE";
  description: string;
  quantity: number;
  unitAmountPaise: number;
  taxRateBps: number;
  amountPaise: number;
  sortOrder: number;
};

export type TaxBreakdown = {
  /** Gross amount charged (tax-inclusive when GST applies). */
  totalPaise: number;
  taxablePaise: number;
  taxPaise: number;
  rateBps: number;
  mode: GstMode;
  lines: TaxLineDraft[];
};

function parseRateBps(): number {
  const raw = process.env.INVOICE_GST_RATE_BPS?.trim();
  if (!raw) return 1800;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 50_000) return 1800;
  return Math.floor(n);
}

export function getInvoiceGstMode(): GstMode {
  const raw = (process.env.INVOICE_GST_MODE ?? "cgst_sgst").trim().toLowerCase();
  if (raw === "igst" || raw === "none" || raw === "cgst_sgst") return raw;
  return "cgst_sgst";
}

/**
 * Split a tax-inclusive gross into taxable + GST lines.
 * When mode is `none` or rate is 0, a single LINE_ITEM covers the full amount.
 */
export function buildTaxInclusiveBreakdown(input: {
  totalPaise: number;
  lineDescription: string;
  mode?: GstMode;
  rateBps?: number;
}): TaxBreakdown {
  const mode = input.mode ?? getInvoiceGstMode();
  const rateBps = input.rateBps ?? parseRateBps();
  const totalPaise = Math.max(0, Math.floor(input.totalPaise));

  if (mode === "none" || rateBps === 0 || totalPaise === 0) {
    return {
      totalPaise,
      taxablePaise: totalPaise,
      taxPaise: 0,
      rateBps: 0,
      mode: mode === "none" ? "none" : mode,
      lines: [
        {
          kind: "LINE_ITEM",
          description: input.lineDescription,
          quantity: 1,
          unitAmountPaise: totalPaise,
          taxRateBps: 0,
          amountPaise: totalPaise,
          sortOrder: 0,
        },
      ],
    };
  }

  const taxablePaise = Math.round(totalPaise / (1 + rateBps / 10_000));
  const taxPaise = totalPaise - taxablePaise;
  const lines: TaxLineDraft[] = [
    {
      kind: "LINE_ITEM",
      description: input.lineDescription,
      quantity: 1,
      unitAmountPaise: taxablePaise,
      taxRateBps: rateBps,
      amountPaise: taxablePaise,
      sortOrder: 0,
    },
  ];

  if (mode === "igst") {
    lines.push({
      kind: "IGST",
      description: `IGST (${(rateBps / 100).toFixed(2)}%)`,
      quantity: 1,
      unitAmountPaise: taxPaise,
      taxRateBps: rateBps,
      amountPaise: taxPaise,
      sortOrder: 1,
    });
  } else {
    const halfRate = Math.floor(rateBps / 2);
    const cgst = Math.floor(taxPaise / 2);
    const sgst = taxPaise - cgst;
    lines.push(
      {
        kind: "CGST",
        description: `CGST (${(halfRate / 100).toFixed(2)}%)`,
        quantity: 1,
        unitAmountPaise: cgst,
        taxRateBps: halfRate,
        amountPaise: cgst,
        sortOrder: 1,
      },
      {
        kind: "SGST",
        description: `SGST (${(halfRate / 100).toFixed(2)}%)`,
        quantity: 1,
        unitAmountPaise: sgst,
        taxRateBps: halfRate,
        amountPaise: sgst,
        sortOrder: 2,
      },
    );
  }

  return {
    totalPaise,
    taxablePaise,
    taxPaise,
    rateBps,
    mode,
    lines,
  };
}
