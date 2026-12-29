import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listInvoicesForUser } from "@docbook/business-logic";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { requireAuthedUser } from "@/lib/api-auth";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { fmtDate, humanizeEnum } from "@/lib/status";
import { DataList } from "@/components/ui/data-list/data-list";

function formatInr(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}

export default function PatientInvoicesPage() {
  return (
    <Suspense
      fallback={
        <PageShell>
          <p className="text-sm text-muted-foreground">Loading…</p>
        </PageShell>
      }
    >
      <InvoicesContent />
    </Suspense>
  );
}

async function InvoicesContent() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) redirect("/login?next=/patient/invoices");

  const invoices = await listInvoicesForUser(prisma, authed.userId, { take: 500 });

  return (
    <PageShell>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Invoices
          </h1>
          <p className="text-sm text-muted-foreground">
            Tax invoices for paid appointments and subscriptions.
          </p>
        </div>

        {invoices.length === 0 ? (
          <EmptyState art="shield"
            icon={<ReceiptText aria-hidden />}
            title="No invoices yet"
            description="Tax invoices appear here after you pay for a visit or a plan."
          />
        ) : (
          <DataList
            listId="patient-invoices"
            label="Invoices"
            columns={[
              { id: "number", header: "Invoice" },
              { id: "date", header: "Date" },
              { id: "for", header: "For" },
              { id: "items", header: "Details" },
              { id: "tax", header: "Tax (₹)", align: "right" },
              { id: "amount", header: "Amount (₹)", align: "right" },
              { id: "actions", header: "Actions", actions: true },
            ]}
            rows={invoices.map((inv) => ({
              id: inv.id,
              cells: {
                number: { v: inv.invoiceNumber, node: <span className="font-medium">{inv.invoiceNumber}</span> },
                date: { v: fmtDate(inv.issuedAt), sort: new Date(inv.issuedAt).getTime() },
                for: { v: humanizeEnum(inv.payment.purpose) },
                items: { v: inv.lines.map((l) => `${humanizeEnum(l.kind)}: ${l.description}`).join("; ") || null },
                tax: { v: inv.taxPaise / 100, node: formatInr(inv.taxPaise) },
                amount: { v: inv.amountPaise / 100, node: formatInr(inv.amountPaise) },
                actions: {
                  v: null,
                  node: (
                    <a href={`/api/v1/invoices/${inv.id}/pdf`} className="uv-btn-ghost h-9 w-fit text-sm">
                      Download PDF
                    </a>
                  ),
                },
              },
              card: (
              <div className="uv-panel flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium">{inv.invoiceNumber}</p>
                  <p className="text-sm text-muted-foreground">
                    {fmtDate(inv.issuedAt)}
                  </p>
                </div>
                <p className="text-sm">
                  {formatInr(inv.amountPaise)}, tax {formatInr(inv.taxPaise)} ·{" "}
                  {humanizeEnum(inv.payment.purpose)}
                </p>
                {inv.lines.length > 0 ? (
                  <ul className="text-xs text-muted-foreground">
                    {inv.lines.map((l) => (
                      <li key={l.id}>
                        {humanizeEnum(l.kind)}: {l.description} — {formatInr(l.amountPaise)}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <a
                  href={`/api/v1/invoices/${inv.id}/pdf`}
                  className="uv-btn-ghost h-9 w-fit text-sm"
                >
                  Download PDF
                </a>
              </div>
              ),
            }))}
          />
        )}
      </div>
    </PageShell>
  );
}
