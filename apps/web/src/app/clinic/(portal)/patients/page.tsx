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

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "—";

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
  const data = await clinicRegistry(prisma, ctx.me.user.id, { q, page: Number(sp.page) || 1 });
  const pageHref = (p: number) => `/clinic/patients?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <form action="/clinic/patients" className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Search name or phone" aria-label="Search patients" className="uv-input h-9 w-full pl-9" />
        </form>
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
        <div className="uv-panel overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Patient</th>
                <th className="px-4 py-2 font-medium">Visits</th>
                <th className="px-4 py-2 font-medium">Last visit</th>
                <th className="px-4 py-2 font-medium">Doctors</th>
                <th className="px-4 py-2 font-medium">Branches</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.patients.map((p) => (
                <tr key={p.key} className="hover:bg-muted/40">
                  <td className="px-4 py-2.5">
                    <Link href={`/clinic/patients/${encodeURIComponent(p.key)}`} className="font-medium hover:text-brand">
                      {p.name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {p.phone ?? "—"}
                      {p.merged ? ` · ${p.merged + 1} records merged` : ""}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">
                    {p.visits}
                    {p.upcoming ? <span className="ml-1.5 rounded-full bg-brand-soft px-1.5 text-[10px] text-brand">+{p.upcoming} booked</span> : null}
                    {p.noShows ? <span className="ml-1.5 text-[11px] text-muted-foreground">{p.noShows} missed</span> : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5">{day(p.lastVisit)}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{p.doctors.join(", ")}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{p.branches.join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
