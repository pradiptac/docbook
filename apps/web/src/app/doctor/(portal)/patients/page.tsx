import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { prisma } from "@docbook/database";
import { listMyPatients } from "@docbook/business-logic";
import { requireActingDoctorPage } from "@/lib/acting-doctor";
import { PageHeader } from "@/components/ui/page-header";
import { PatientList } from "./patient-list";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming visits" },
  { key: "overdue", label: "Follow-up overdue" },
  { key: "due", label: "Due soon" },
  { key: "lapsed", label: "Not seen in 6+ months" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

async function Content({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  const sp = await searchParams;
  const acting = await requireActingDoctorPage("/doctor/patients", "patients");
  const filter: FilterKey = FILTERS.some((f) => f.key === sp.filter) ? (sp.filter as FilterKey) : "all";
  const q = (sp.q ?? "").slice(0, 80);
  const data = await listMyPatients(prisma, acting.doctorUserId, { q, filter }).catch(() => null);
  if (!data) redirect("/register/doctor");

  const href = (f: FilterKey) => {
    const p = new URLSearchParams();
    if (f !== "all") p.set("filter", f);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/doctor/patients?${s}` : "/doctor/patients";
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <form action="/doctor/patients" className="relative w-full sm:w-72">
          {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name or phone"
            aria-label="Search patients"
            className="uv-input h-9 w-full pl-9"
          />
        </form>
        <nav className="flex flex-wrap gap-1.5" aria-label="Filter patients">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={href(f.key)}
              aria-current={filter === f.key ? "page" : undefined}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                filter === f.key ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
              <span className="tabular-nums opacity-70">{data.counts[f.key] ?? 0}</span>
            </Link>
          ))}
        </nav>
      </div>
      <PatientList patients={data.patients} canRemind={acting.as === "doctor"} />
    </div>
  );
}

export default function DoctorPatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  return (
    <>
      <PageHeader
        title="My patients"
        description="Everyone who has booked or seen you. Open a patient for their visits, notes and what is booked next."
      />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
