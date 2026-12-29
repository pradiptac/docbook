import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getObjectStore } from "../storage/object-store";
import { renderInvoicePdf } from "./pdf";
import { getInvoiceSeller } from "./seller";
import { buildTaxInclusiveBreakdown, type GstMode } from "./tax";

const invoiceInclude = {
  lines: { orderBy: { sortOrder: "asc" as const } },
  payment: {
    select: {
      id: true,
      purpose: true,
      payerUserId: true,
      amountPaise: true,
      currency: true,
      status: true,
      appointmentId: true,
      subscriptionId: true,
      paidAt: true,
    },
  },
} satisfies Prisma.InvoiceInclude;

export type InvoiceWithRelations = Prisma.InvoiceGetPayload<{
  include: typeof invoiceInclude;
}>;

export function toInvoiceDto(row: InvoiceWithRelations) {
  return {
    id: row.id,
    invoiceNumber: row.invoiceNumber,
    amountPaise: row.amountPaise,
    taxPaise: row.taxPaise,
    currency: row.currency,
    status: row.status,
    billingName: row.billingName,
    buyerGstin: row.buyerGstin ?? null,
    planSnapshot: row.planSnapshot,
    pdfAvailable: Boolean(row.pdfObjectKey),
    einvoice: {
      status: row.einvoiceStatus ?? "NOT_REQUESTED",
      irn: row.irn ?? null,
      ackNo: row.ackNo ?? null,
      ackDate: row.ackDate?.toISOString() ?? null,
      signedQr: row.signedQr ?? null,
      error: row.einvoiceError ?? null,
    },
    issuedAt: row.issuedAt.toISOString(),
    payment: {
      id: row.payment.id,
      purpose: row.payment.purpose,
      status: row.payment.status,
      appointmentId: row.payment.appointmentId,
      subscriptionId: row.payment.subscriptionId,
      paidAt: row.payment.paidAt?.toISOString() ?? null,
    },
    lines: row.lines.map((l) => ({
      id: l.id,
      kind: l.kind,
      description: l.description,
      quantity: l.quantity,
      unitAmountPaise: l.unitAmountPaise,
      taxRateBps: l.taxRateBps,
      amountPaise: l.amountPaise,
      sortOrder: l.sortOrder,
    })),
  };
}

export async function listInvoicesForUser(db: PrismaClient, userId: string, opts: { take?: number } = {}) {
  const rows = await db.invoice.findMany({
    where: { payment: { payerUserId: userId } },
    include: invoiceInclude,
    orderBy: { issuedAt: "desc" },
    take: opts.take ?? 50,
  });
  return rows.map(toInvoiceDto);
}

export async function getInvoiceForUser(
  db: PrismaClient,
  userId: string,
  invoiceId: string,
) {
  const row = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: invoiceInclude,
  });
  if (!row || row.payment.payerUserId !== userId) {
    throw new AuthorizationError("NOT_FOUND", "Invoice not found.", 404);
  }
  return row;
}

export async function ensureInvoicePdf(
  db: PrismaClient,
  invoice: InvoiceWithRelations,
): Promise<{ objectKey: string; body: Buffer }> {
  const store = getObjectStore();
  if (invoice.pdfObjectKey) {
    const body = await store.get(invoice.pdfObjectKey);
    return { objectKey: invoice.pdfObjectKey, body };
  }

  const lines =
    invoice.lines.length > 0
      ? invoice.lines.map((l) => ({
          kind: l.kind,
          description: l.description,
          quantity: l.quantity,
          unitAmountPaise: l.unitAmountPaise,
          amountPaise: l.amountPaise,
        }))
      : [
          {
            kind: "LINE_ITEM",
            description: "Payment",
            quantity: 1,
            unitAmountPaise: invoice.amountPaise - invoice.taxPaise,
            amountPaise: invoice.amountPaise - invoice.taxPaise,
          },
          ...(invoice.taxPaise > 0
            ? [
                {
                  kind: "IGST",
                  description: "Tax",
                  quantity: 1,
                  unitAmountPaise: invoice.taxPaise,
                  amountPaise: invoice.taxPaise,
                },
              ]
            : []),
        ];

  const body = renderInvoicePdf({
    invoiceNumber: invoice.invoiceNumber,
    issuedAt: invoice.issuedAt,
    billingName: invoice.billingName,
    currency: invoice.currency,
    amountPaise: invoice.amountPaise,
    taxPaise: invoice.taxPaise,
    purpose: invoice.payment.purpose,
    seller: await getInvoiceSeller(db),
    lines,
  });

  const stored = await store.put({
    folder: "invoices",
    fileName: `${invoice.invoiceNumber}.pdf`,
    contentType: "application/pdf",
    body,
  });

  await db.invoice.update({
    where: { id: invoice.id },
    data: { pdfObjectKey: stored.objectKey },
  });

  return { objectKey: stored.objectKey, body };
}

export async function createInvoiceForPayment(
  db: PrismaClient,
  paymentId: string,
  opts: {
    amountPaise: number;
    currency: string;
    billingName?: string;
    planSnapshot?: Prisma.InputJsonValue;
    lineDescription: string;
    invoiceNumber: string;
    /** GST agreed at checkout. Left out: the rate and split from the environment. */
    gst?: { rateBps: number; mode: GstMode };
  },
) {
  const existing = await db.invoice.findUnique({
    where: { paymentId },
    include: invoiceInclude,
  });
  if (existing) return existing;

  const breakdown = buildTaxInclusiveBreakdown({
    totalPaise: opts.amountPaise,
    lineDescription: opts.lineDescription,
    ...opts.gst,
  });

  return db.invoice.create({
    data: {
      paymentId,
      invoiceNumber: opts.invoiceNumber,
      amountPaise: opts.amountPaise,
      taxPaise: breakdown.taxPaise,
      currency: opts.currency,
      status: "ISSUED",
      billingName: opts.billingName,
      planSnapshot: opts.planSnapshot,
      lines: {
        create: breakdown.lines.map((l) => ({
          kind: l.kind,
          description: l.description,
          quantity: l.quantity,
          unitAmountPaise: l.unitAmountPaise,
          taxRateBps: l.taxRateBps,
          amountPaise: l.amountPaise,
          sortOrder: l.sortOrder,
        })),
      },
    },
    include: invoiceInclude,
  });
}
