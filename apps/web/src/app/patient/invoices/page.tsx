import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@docbook/database";
import { listInvoicesForUser } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { requireAuthedUser } from "@/lib/api-auth";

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
  if (authed instanceof Response) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">
          <Link href="/login" className="underline">
            Sign in
          </Link>{" "}
          to view invoices.
        </p>
      </PageShell>
    );
  }

  const invoices = await listInvoicesForUser(prisma, authed.userId);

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
          <p className="text-sm text-muted-foreground">No invoices yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {invoices.map((inv) => (
              <li key={inv.id} className="uv-panel flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium">{inv.invoiceNumber}</p>
                  <p className="text-sm text-muted-foreground">
                    {inv.issuedAt.slice(0, 10)}
                  </p>
                </div>
                <p className="text-sm">
                  {formatInr(inv.amountPaise)}, tax {formatInr(inv.taxPaise)} ·{" "}
                  {inv.payment.purpose.toLowerCase()}
                </p>
                {inv.lines.length > 0 ? (
                  <ul className="text-xs text-muted-foreground">
                    {inv.lines.map((l) => (
                      <li key={l.id}>
                        {l.kind}: {l.description} — {formatInr(l.amountPaise)}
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
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  );
}
