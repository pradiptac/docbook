import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings2 } from "lucide-react";
import { prisma } from "@docbook/database";
import { listAdminConsults, listInstantConsultPrices, requireRoles } from "@docbook/business-logic";
import { INSTANT_CONSULT_STATUSES } from "@docbook/validation";
import { getCurrentUserContext } from "@/lib/session";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { PageHeader } from "@/components/ui/page-header";
import { ConsultStatusBadge } from "@/components/consult/status-badge";
import { inr, istDateTime } from "@/components/consult/format";
import { PriceEditor } from "./price-editor";

const LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Unpaid",
  QUEUED: "Waiting",
  ACTIVE: "Active",
  COMPLETED: "Completed",
  EXPIRED: "Timed out",
  CANCELLED: "Cancelled",
};

const COLUMNS: DataListColumn[] = [
  { id: "when", header: "When" },
  { id: "concern", header: "Concern" },
  { id: "patient", header: "Patient" },
  { id: "doctor", header: "Doctor" },
  { id: "price", header: "Price (₹)", align: "right" },
  { id: "share", header: "Doctor share (₹)", align: "right", hiddenByDefault: true },
  { id: "wait", header: "Wait (min)", align: "right" },
  { id: "payment", header: "Payment" },
  { id: "status", header: "Status" },
];

/** The service gives at most 200 at a time. */
const BATCH = 200;
const MAX_ROWS = 1000;

async function Content({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/consults");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const sp = await searchParams;
  const status = (INSTANT_CONSULT_STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status : undefined;
  const [list, prices] = await Promise.all([
    listAdminConsults(prisma, { status, limit: BATCH }),
    listInstantConsultPrices(prisma),
  ]);
  const batches = Math.ceil(Math.min(list.total, MAX_ROWS) / BATCH);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, batches - 1) }, (_, i) => listAdminConsults(prisma, { status, limit: BATCH, offset: (i + 1) * BATCH })),
  );
  const consults = [...new Map([list, ...rest].flatMap((b) => b.items).map((r) => [r.id, r])).values()];
  const all = Object.values(list.counts).reduce((a, b) => a + b, 0);
  const tabs = [{ id: "", label: "All", n: all }, ...INSTANT_CONSULT_STATUSES.map((s) => ({ id: s, label: LABEL[s] ?? s, n: list.counts[s] ?? 0 }))];
  const c = prices.config;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="uv-fade-up"
        eyebrow="Super Admin"
        title="Instant consults"
        description={`On-demand chats. ${c.enabled ? "Open to patients" : "Turned off"} · default ${inr(c.defaultFeePaise)} · refund after ${c.acceptTimeoutMin} min · doctor gets ${c.doctorSharePct}%.`}
        actions={
          <Link href="/admin/settings?section=consult" className="uv-btn-secondary h-9 text-sm">
            <Settings2 className="size-4" aria-hidden />
            Settings
          </Link>
        }
      />

      <nav aria-label="Filter by status" className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => {
          const on = (status ?? "") === tab.id;
          return (
            <Link
              key={tab.id || "all"}
              href={tab.id ? `/admin/consults?status=${tab.id}` : "/admin/consults"}
              aria-current={on ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors ${
                on ? "border-brand bg-brand text-on-brand" : "border-border bg-card hover:bg-muted"
              }`}
            >
              {tab.label}
              <span className={`text-xs ${on ? "opacity-90" : "text-muted-foreground"}`}>{tab.n}</span>
            </Link>
          );
        })}
      </nav>

      <DataList
        listId="admin-consults"
        label="Instant consults"
        columns={COLUMNS}
        rows={consults.map((r) => ({
          id: r.id,
          cells: {
            when: {
              v: istDateTime(r.createdAt),
              sort: r.createdAt,
              node: (
                <Link href={`/patient/consults/${r.id}`} className="whitespace-nowrap text-brand underline-offset-4 hover:underline">
                  {istDateTime(r.createdAt)}
                </Link>
              ),
            },
            concern: { v: r.topic },
            patient: { v: r.patient },
            doctor: {
              v: r.doctor?.name,
              node: r.doctor ? (
                <Link href={`/doctor/${r.doctor.slug}`} className="hover:underline">
                  {r.doctor.name}
                </Link>
              ) : null,
            },
            price: {
              v: r.feePaise / 100,
              node: (
                <span className="whitespace-nowrap">
                  {inr(r.feePaise)}
                  <span className="block text-[11px] text-muted-foreground">doctor {inr(r.doctorSharePaise)}</span>
                </span>
              ),
            },
            share: { v: r.doctorSharePaise / 100, node: inr(r.doctorSharePaise) },
            wait: { v: r.waitMin, node: r.waitMin != null ? `${r.waitMin} min` : null },
            payment: { v: r.paymentStatus?.toLowerCase().replace(/_/g, " ") },
            status: { v: LABEL[r.status] ?? r.status, node: <ConsultStatusBadge status={r.status} free={r.feePaise === 0} /> },
          },
        }))}
        empty={
          <p className="uv-panel px-4 py-8 text-center text-sm text-muted-foreground">
            No consults{status ? ` with status ${LABEL[status]?.toLowerCase()}` : ""} yet.
          </p>
        }
      />

      <PriceEditor key={sp.q ?? ""} search={typeof sp.q === "string" ? sp.q.slice(0, 80) : ""} initial={prices.specialities} defaultFeePaise={c.defaultFeePaise} />
    </div>
  );
}

export default function AdminConsultsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading consults…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
