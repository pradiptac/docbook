import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings2 } from "lucide-react";
import { prisma } from "@docbook/database";
import { listAdminConsults, listInstantConsultPrices, requireRoles } from "@docbook/business-logic";
import { INSTANT_CONSULT_STATUSES } from "@docbook/validation";
import { getCurrentUserContext } from "@/lib/session";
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
    listAdminConsults(prisma, { status, limit: 100 }),
    listInstantConsultPrices(prisma),
  ]);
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

      <div className="uv-panel overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-border text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">When</th>
              <th className="px-4 py-2.5 font-medium">Concern</th>
              <th className="px-4 py-2.5 font-medium">Patient</th>
              <th className="px-4 py-2.5 font-medium">Doctor</th>
              <th className="px-4 py-2.5 text-right font-medium">Price</th>
              <th className="px-4 py-2.5 text-right font-medium">Wait</th>
              <th className="px-4 py-2.5 font-medium">Payment</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  No consults{status ? ` with status ${LABEL[status]?.toLowerCase()}` : ""} yet.
                </td>
              </tr>
            ) : (
              list.items.map((r) => (
                <tr key={r.id} className="hover:bg-muted/50">
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <Link href={`/patient/consults/${r.id}`} className="text-brand underline-offset-4 hover:underline">
                      {istDateTime(r.createdAt)}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{r.topic}</td>
                  <td className="px-4 py-2.5">{r.patient}</td>
                  <td className="px-4 py-2.5">{r.doctor ? <Link href={`/doctor/${r.doctor.slug}`} className="hover:underline">{r.doctor.name}</Link> : "—"}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                    {inr(r.feePaise)}
                    <span className="block text-[11px] text-muted-foreground">doctor {inr(r.doctorSharePaise)}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.waitMin != null ? `${r.waitMin} min` : "—"}</td>
                  <td className="px-4 py-2.5 text-xs">{r.paymentStatus?.toLowerCase().replace(/_/g, " ") ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <ConsultStatusBadge status={r.status} free={r.feePaise === 0} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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
