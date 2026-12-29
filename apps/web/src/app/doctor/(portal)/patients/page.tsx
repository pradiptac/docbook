import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Megaphone, Search, Tags, X } from "lucide-react";
import { prisma } from "@docbook/database";
import { listMyPatients } from "@docbook/business-logic";
import { requireActingDoctorPage } from "@/lib/acting-doctor";
import { PageHeader } from "@/components/ui/page-header";
import { PatientList } from "./patient-list";
import { tagTone } from "@/lib/tag-tone";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming visits" },
  { key: "overdue", label: "Follow-up overdue" },
  { key: "due", label: "Due soon" },
  { key: "lapsed", label: "Not seen in 6+ months" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

async function Content({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; tag?: string }> }) {
  const sp = await searchParams;
  const acting = await requireActingDoctorPage("/doctor/patients", "patients");
  const filter: FilterKey = FILTERS.some((f) => f.key === sp.filter) ? (sp.filter as FilterKey) : "all";
  const q = (sp.q ?? "").slice(0, 80);
  const tag = sp.tag?.trim().toLowerCase().slice(0, 24) || null;
  const data = await listMyPatients(prisma, acting.doctorUserId, { q, filter, tag, take: 1000 }).catch(() => null);
  if (!data) redirect("/register/doctor");

  const href = (f: FilterKey, t: string | null = tag) => {
    const p = new URLSearchParams();
    if (f !== "all") p.set("filter", f);
    if (q) p.set("q", q);
    if (t) p.set("tag", t);
    const s = p.toString();
    return s ? `/doctor/patients?${s}` : "/doctor/patients";
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {q || (data.counts.all ?? 0) > 1000 ? (
          <form action="/doctor/patients" className="relative w-full sm:w-72">
            {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
            {tag ? <input type="hidden" name="tag" value={tag} /> : null}
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search all by name or phone"
              aria-label="Search patients"
              className="uv-input h-9 w-full pl-9"
            />
          </form>
        ) : null}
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
      {data.tags.length ? (
        <nav className="flex flex-wrap items-center gap-1.5" aria-label="Filter by your tags">
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Tags className="size-3.5" aria-hidden />
            Your tags
          </span>
          {data.tags.map((t) => (
            <Link
              key={t.tag}
              href={href(filter, tag === t.tag ? null : t.tag)}
              aria-current={tag === t.tag ? "page" : undefined}
              className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium ${tagTone(t.tag)} ${
                tag === t.tag ? "ring-2 ring-current ring-offset-1 ring-offset-background" : "opacity-90 hover:opacity-100"
              }`}
            >
              {t.tag}
              <span className="tabular-nums opacity-70">{t.count}</span>
              {tag === t.tag ? <X className="size-3" aria-hidden /> : null}
            </Link>
          ))}
          {tag && acting.as === "doctor" ? (
            <Link
              href={`/doctor/announcements?tag=${encodeURIComponent(tag)}`}
              className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-full border border-brand/40 px-3 text-xs font-medium text-brand hover:bg-brand-soft"
            >
              <Megaphone className="size-3.5" aria-hidden />
              Message patients tagged “{tag}”
            </Link>
          ) : null}
        </nav>
      ) : null}
      <PatientList patients={data.patients} canRemind={acting.as === "doctor"} />
    </div>
  );
}

export default function DoctorPatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; tag?: string }> }) {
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
