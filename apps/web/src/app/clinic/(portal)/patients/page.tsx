import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { prisma } from "@docbook/database";
import { clinicRegistry, getMemberClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { PageHeader } from "@/components/ui/page-header";
import { DuplicateSuggestions } from "./duplicates";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Patient" },
  { id: "phone", header: "Phone" },
  { id: "visits", header: "Visits", align: "right" },
  { id: "upcoming", header: "Booked", align: "right" },
  { id: "missed", header: "Missed", align: "right" },
  { id: "last", header: "Last visit" },
  { id: "doctors", header: "Doctors" },
  { id: "branches", header: "Branches" },
];

async function Content({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/patients");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const clinic = await getMemberClinic(prisma, ctx.me.user.id);
  const gate = clinicPortalGate({ roles: ctx.roles, hasClinic: clinic != null, branchCount: clinic?.branches.length ?? 0 });
  if (gate.action === "redirect") redirect(gate.href);
  const q = (sp.q ?? "").slice(0, 80);
    // Every record is already loaded to spot duplicates, so the list takes 1000 at a time.
  const data = await clinicRegistry(prisma, ctx.me.user.id, { q, page: Number(sp.page) || 1, pageSize: 1000 });
  const pageHref = (p: number) => `/clinic/patients?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
                {q || data.total > 1000 ? (
          <form action="/clinic/patients" className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={q} placeholder="Search all by name or phone" aria-label="Search all patients" className="uv-input h-9 w-full pl-9" />
          </form>
        ) : null}
        <span className="text-sm text-muted-foreground">
          {q ? `${data.matched} of ${data.total} patients` : `${data.total} ${data.total === 1 ? "patient" : "patients"}`}
        </span>
      </div>

      {data.canMerge && data.duplicates.length ? <DuplicateSuggestions items={data.duplicates} /> : null}

      {data.patients.length === 0 ? (
        <div className="uv-panel p-8 text-center text-sm text-muted-foreground">
          {q ? "No one matches that search." : "Patients appear here after their first visit."}
        </div>
      ) : (
        <DataList
          listId="clinic-patients"
          label="Patients"
          columns={COLUMNS}
          rows={data.patients.map((p) => ({
            id: p.key,
            keywords: p.phone?.replace(/\D/g, ""),
            cells: {
              name: {
                v: p.name,
                node: (
                  <>
                    <Link href={`/clinic/patients/${encodeURIComponent(p.key)}`} className="font-medium hover:text-brand">
                      {p.name}
                    </Link>
                    {p.merged ? <span className="block text-xs text-muted-foreground">{p.merged + 1} records merged</span> : null}
                  </>
                ),
              },
              phone: { v: p.phone },
              visits: { v: p.visits },
              upcoming: {
                v: p.upcoming,
                node: p.upcoming ? <span className="rounded-full bg-brand-soft px-1.5 text-[11px] text-brand">+{p.upcoming} booked</span> : undefined,
              },
              missed: { v: p.noShows },
              last: { v: p.lastVisit ? formatDate(p.lastVisit) : null, sort: p.lastVisit },
              doctors: { v: p.doctors.join(", ") },
              branches: { v: p.branches.join(", ") || null },
            },
          }))}
        />
      )}

      {data.pages > 1 ? (
        <nav className="flex items-center justify-center gap-2 text-sm" aria-label="Pages">
          {data.page > 1 ? (
            <Link href={pageHref(data.page - 1)} className="uv-btn-ghost h-9 px-3">
              Previous
            </Link>
          ) : null}
          <span className="text-muted-foreground">
            Page {data.page} of {data.pages}
          </span>
          {data.page < data.pages ? (
            <Link href={pageHref(data.page + 1)} className="uv-btn-ghost h-9 px-3">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

export default function ClinicPatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  return (
    <>
      <PageHeader title="Patients" description="Everyone your clinic has seen, across doctors and branches." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
