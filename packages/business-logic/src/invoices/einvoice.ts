import type { PrismaClient } from "@docbook/database";
import type { RequestEinvoiceInput } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getInvoiceSeller } from "./seller";
import {
  toInvoiceDto,
  type InvoiceWithRelations,
} from "./service";

type InvoiceDto = ReturnType<typeof toInvoiceDto>;

export type EinvoiceIssueResult = {
  provider: string;
  irn: string;
  ackNo: string;
  ackDate: Date;
  signedQr: string;
};

export type EinvoiceProvider = {
  name: string;
  issue(input: {
    invoiceNumber: string;
    amountPaise: number;
    taxPaise: number;
    sellerGstin: string | null;
    buyerGstin: string | null;
    billingName: string | null;
  }): Promise<EinvoiceIssueResult>;
};

let shared: EinvoiceProvider | undefined;

export function setEinvoiceProviderForTests(
  provider: EinvoiceProvider | undefined,
) {
  shared = provider;
}

export function createConsoleEinvoiceProvider(): EinvoiceProvider {
  return {
    name: "console",
    async issue(input) {
      const stamp = Date.now().toString(36).toUpperCase();
      const irn = `CONSOLE-IRN-${input.invoiceNumber.replace(/[^A-Z0-9]/gi, "").slice(0, 16)}-${stamp}`;
      console.info(
        `[docbook:einvoice] console issue invoice=${input.invoiceNumber} irn=${irn} seller=${input.sellerGstin ?? "-"} buyer=${input.buyerGstin ?? "-"}`,
      );
      return {
        provider: "console",
        irn,
        ackNo: `ACK-${stamp}`,
        ackDate: new Date(),
        signedQr: `data:text/plain;base64,${Buffer.from(irn).toString("base64")}`,
      };
    },
  };
}

export function createHttpEinvoiceProvider(): EinvoiceProvider {
  const baseUrl =
    process.env.EINVOICE_API_BASE_URL?.trim() ||
    "https://einvoice.example.invalid";
  const apiKey = process.env.EINVOICE_API_KEY!.trim();

  return {
    name: "http",
    async issue(input) {
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/irn`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          invoiceNumber: input.invoiceNumber,
          amountPaise: input.amountPaise,
          taxPaise: input.taxPaise,
          sellerGstin: input.sellerGstin,
          buyerGstin: input.buyerGstin,
          billingName: input.billingName,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`E-invoice provider error ${res.status}: ${text}`);
      }
      const data = (await res.json()) as {
        irn?: string;
        ackNo?: string;
        ackDate?: string;
        signedQr?: string;
      };
      if (!data.irn || !data.ackNo) {
        throw new Error("E-invoice provider response missing irn/ackNo");
      }
      return {
        provider: "http",
        irn: data.irn,
        ackNo: data.ackNo,
        ackDate: data.ackDate ? new Date(data.ackDate) : new Date(),
        signedQr: data.signedQr ?? `irn:${data.irn}`,
      };
    },
  };
}

export function getEinvoiceProvider(): EinvoiceProvider {
  if (shared) return shared;
  if (process.env.EINVOICE_API_KEY?.trim()) {
    return createHttpEinvoiceProvider();
  }
  return createConsoleEinvoiceProvider();
}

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
} as const;

export async function requestEinvoiceForUser(
  db: PrismaClient,
  userId: string,
  invoiceId: string,
  input: RequestEinvoiceInput,
): Promise<InvoiceDto> {
  const row = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: invoiceInclude,
  });
  if (!row || row.payment.payerUserId !== userId) {
    throw new AuthorizationError("NOT_FOUND", "Invoice not found.", 404);
  }
  return requestEinvoice(db, row as InvoiceWithRelations, input, userId);
}

export async function requestEinvoiceAsAdmin(
  db: PrismaClient,
  actorId: string,
  invoiceId: string,
  input: RequestEinvoiceInput,
): Promise<InvoiceDto> {
  const row = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: invoiceInclude,
  });
  if (!row) {
    throw new AuthorizationError("NOT_FOUND", "Invoice not found.", 404);
  }
  return requestEinvoice(db, row as InvoiceWithRelations, input, actorId);
}

async function requestEinvoice(
  db: PrismaClient,
  invoice: InvoiceWithRelations,
  input: RequestEinvoiceInput,
  actorId: string,
): Promise<InvoiceDto> {
  if (invoice.status !== "ISSUED") {
    throw new AuthorizationError(
      "EINVOICE_NOT_ELIGIBLE",
      "Only issued invoices can request an IRN.",
      409,
    );
  }

  if (invoice.einvoiceStatus === "ISSUED" && invoice.irn && !input.force) {
    return toInvoiceDto(
      (await db.invoice.findUniqueOrThrow({
        where: { id: invoice.id },
        include: invoiceInclude,
      })) as InvoiceWithRelations,
    );
  }

  const seller = await getInvoiceSeller(db);
  const buyerGstin = input.buyerGstin?.toUpperCase() ?? invoice.buyerGstin;

  await db.invoice.update({
    where: { id: invoice.id },
    data: {
      buyerGstin,
      einvoiceStatus: "PENDING",
      einvoiceError: null,
    },
  });

  try {
    const provider = getEinvoiceProvider();
    const result = await provider.issue({
      invoiceNumber: invoice.invoiceNumber,
      amountPaise: invoice.amountPaise,
      taxPaise: invoice.taxPaise,
      sellerGstin: seller.gstin,
      buyerGstin,
      billingName: invoice.billingName,
    });

    const updated = await db.$transaction(async (tx) => {
      const row = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          einvoiceStatus: "ISSUED",
          irn: result.irn,
          ackNo: result.ackNo,
          ackDate: result.ackDate,
          signedQr: result.signedQr,
          einvoiceError: null,
          buyerGstin,
        },
        include: invoiceInclude,
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: "invoice.einvoice_issued",
          entityType: "invoice",
          entityId: invoice.id,
          metadata: {
            provider: result.provider,
            irn: result.irn,
            ackNo: result.ackNo,
          },
        },
      });
      return row;
    });

    return toInvoiceDto(updated as InvoiceWithRelations);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "E-invoice request failed";
    await db.invoice.update({
      where: { id: invoice.id },
      data: {
        einvoiceStatus: "FAILED",
        einvoiceError: message.slice(0, 500),
      },
    });
    throw new AuthorizationError("EINVOICE_FAILED", message, 502);
  }
}
