import { formatIstDate } from "../utils/date-format";
function escapePdfText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function formatInr(paise: number): string {
  return `INR ${(paise / 100).toFixed(2)}`;
}

export type InvoicePdfInput = {
  invoiceNumber: string;
  issuedAt: Date;
  billingName: string | null;
  currency: string;
  amountPaise: number;
  taxPaise: number;
  purpose: string;
  seller?: {
    name: string;
    gstin: string | null;
    address: string | null;
    email: string | null;
    phone: string | null;
  };
  lines: Array<{
    kind: string;
    description: string;
    quantity: number;
    unitAmountPaise: number;
    amountPaise: number;
  }>;
};

/**
 * Minimal single-page PDF (Helvetica) — no native deps.
 */
export function renderInvoicePdf(input: InvoicePdfInput): Buffer {
  const contentOps: string[] = [];
  let y = 750;
  const write = (text: string, size = 11, x = 50) => {
    contentOps.push(
      `BT /F1 ${size} Tf ${x} ${y} Td (${escapePdfText(text)}) Tj ET`,
    );
    y -= size + 6;
  };

  write("Tax Invoice", 18);
  y -= 4;
  if (input.seller) {
    write(`Seller: ${input.seller.name}`, 12);
    if (input.seller.gstin) write(`GSTIN: ${input.seller.gstin}`, 10);
    if (input.seller.address) write(input.seller.address, 10);
    if (input.seller.email || input.seller.phone) {
      write(
        [input.seller.email, input.seller.phone].filter(Boolean).join(" · "),
        10,
      );
    }
    y -= 6;
  }
  write(`Invoice: ${input.invoiceNumber}`, 12);
  write(`Issued: ${formatIstDate(input.issuedAt)}`);
  write(`Bill to: ${input.billingName?.trim() || "Customer"}`);
  write(`Purpose: ${input.purpose}`);
  y -= 8;
  write("Line items", 12);
  y -= 2;

  for (const line of input.lines) {
    const qty = line.quantity > 1 ? ` x${line.quantity}` : "";
    write(
      `${line.kind}  ${line.description}${qty}  ${formatInr(line.amountPaise)}`,
      10,
    );
  }

  y -= 10;
  write(`Tax: ${formatInr(input.taxPaise)}`, 11);
  write(`Total (${input.currency}): ${formatInr(input.amountPaise)}`, 13);
  y -= 16;
  write(
    "This is a system-generated invoice. GST treatment is configurable (D-026).",
    9,
  );

  const stream = contentOps.join("\n");
  const objects: string[] = [];
  objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  objects.push(
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
  );
  objects.push(
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
  );
  objects.push(
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
  );
  objects.push(
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  );

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}
