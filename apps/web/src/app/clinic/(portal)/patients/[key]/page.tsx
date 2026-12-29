import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  History,
  House,
  Mail,
  Phone,
  Stethoscope,
  UserX,
  Video,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { getMemberClinic, listCareVitals, registryPatient, requireRoles } from "@docbook/business-logic";
import { formatIstDateTime } from "@/lib/format-ist";
import { CareVitalsPanel } from "@/components/clinical/care-vitals-panel";
import { getCurrentUserContext } from "@/lib/session";
import { StatusBadge } from "@/components/ui/status-badge";
import { getStatusMeta } from "@/lib/status";
import { EntityAvatar } from "@/components/admin/people-ui";
import { UnlinkButton } from "./unlink";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const VISIT_COLUMNS: DataListColumn[] = [
  { id: "when", header: "When" },
  { id: "doctor", header: "Doctor" },
  { id: "branch", header: "Branch" },
  { id: "how", header: "Type" },
  { id: "token", header: "Token", align: "right" },
  { id: "score", header: "Rated (of 10)", align: "right" },
  { id: "status", header: "Status" },
];

type Detail = Awaited<ReturnType<typeof registryPatient>>;
type Visit = Detail["visits"][number];

const when = (iso: string) => formatIstDateTime(iso);

const MODALITY: Record<string, { label: string; icon: LucideIcon; tone: string }> = {
  TELEMEDICINE: { label: "Video", icon: Video, tone: "bg-hue-sky-soft text-hue-sky" },
  HOME_VISIT: { label: "Home visit", icon: House, tone: "bg-hue-peach-soft text-hue-peach" },
  IN_PERSON: { label: "In clinic", icon: Stethoscope, tone: "bg-hue-teal-soft text-hue-teal" },
};
const RELATION: Record<string, string> = { PARENT: "Parent", SPOUSE: "Spouse", CHILD: "Child", OTHER: "Family" };

function Fact({ icon: Icon, tone, label, value }: { icon: LucideIcon; tone: string; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3">
      <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold">{value}</p>
      </div>
    </div>
  );
}

function VisitList({ visits, listId, label }: { visits: Visit[]; listId: string; label: string }) {
  return (
    <DataList
      listId={listId}
      label={label}
      columns={VISIT_COLUMNS}
      cardsClassName="divide-y divide-border"
      rows={visits.map((v) => {
        const look = MODALITY[v.modality] ?? MODALITY.IN_PERSON!;
        const Icon = look.icon;
        return {
          id: v.id,
          cells: {
            when: { v: when(v.at), sort: v.at },
            doctor: { v: v.doctor },
            branch: { v: v.branch },
            how: { v: look.label },
            token: { v: v.token },
            score: { v: v.score },
            status: { v: getStatusMeta(v.status).label, node: <StatusBadge status={v.status} /> },
          },
          card: (
            <div className="flex flex-wrap items-center gap-3 py-3">
              <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${look.tone}`} title={look.label}>
                <Icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 basis-52">
                <p className="text-sm font-medium tabular-nums">{when(v.at)}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {v.doctor} · {v.branch ?? look.label}
                  {v.token != null ? ` · Token ${v.token}` : ""}
                  {v.score != null ? ` · Rated ${v.score}/10` : ""}
                </p>
              </div>
              <StatusBadge status={v.status} />
            </div>
          ),
        };
      })}
    />
  );
}

async function Content({ params }: { params: Promise<{ key: string }> }) {
  const { key: raw } = await params;
  const key = decodeURIComponent(raw);
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/patients");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const clinic = await getMemberClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/forbidden");
  const p = await registryPatient(prisma, ctx.me.user.id, key, 1000).catch(() => null);
  if (!p) notFound();
  const isOwner = ctx.roles.includes("CLINIC_OWNER") || ctx.roles.includes("SUPER_ADMIN");
  const vitals = await listCareVitals(prisma, ctx.me.user.id, "clinic", p.key, { limit: 300 }).catch(() => []);
  const seen = p.visits.filter((v) => v.status === "COMPLETED").length;
  const missed = p.visits.filter((v) => v.status === "NO_SHOW").length;
  const upcoming = p.visits.filter((v) => v.upcoming).reverse();
  const past = p.visits.filter((v) => !v.upcoming);
  const doctors = [...new Set(p.visits.map((v) => v.doctor))];
  const who = [
    p.relationship && RELATION[p.relationship] ? RELATION[p.relationship] : null,
    p.age != null ? `${p.age} yrs` : null,
    p.bookedBy ? `booked by ${p.bookedBy}` : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/clinic/patients" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> All patients
      </Link>

      <header className="uv-panel flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <EntityAvatar name={p.name} kind="patient" size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">{p.name}</h1>
            <p className="text-sm text-muted-foreground">{who.length ? who.join(" · ") : "Patient"}</p>
          </div>
          {p.phone ? (
            <a href={`tel:${p.phone}`} className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm">
              <Phone className="size-4" aria-hidden /> Call
            </a>
          ) : null}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Fact icon={Phone} tone="bg-hue-teal-soft text-hue-teal" label="Phone" value={p.phone ?? "Not shared"} />
          <Fact icon={Mail} tone="bg-hue-sky-soft text-hue-sky" label="Email" value={p.email} />
          <Fact
            icon={History}
            tone="bg-hue-mint-soft text-hue-mint"
            label="Visits here"
            value={`${seen} completed${missed ? ` · ${missed} missed` : ""}`}
          />
          <Fact
            icon={Stethoscope}
            tone="bg-hue-lavender-soft text-hue-lavender"
            label={doctors.length === 1 ? "Doctor" : "Doctors"}
            value={doctors.join(", ")}
          />
        </div>
      </header>

      {p.aliases.length ? (
        <section className="uv-panel flex flex-col gap-1.5 p-4 text-sm">
          <h2 className="font-semibold">Merged records</h2>
          {p.aliases.map((a) => (
            <div key={a.key} className="flex items-center gap-2">
              <span className="flex-1">{a.name}</span>
              {isOwner ? <UnlinkButton aliasKey={a.key} /> : null}
            </div>
          ))}
        </section>
      ) : null}

      <CareVitalsPanel endpoint={`/api/v1/clinics/me/patients/${encodeURIComponent(p.key)}/vitals`} initial={vitals} />

      <section className="uv-panel flex flex-col p-4 sm:p-5" aria-labelledby="upcoming-h">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
            <CalendarClock className="size-4" aria-hidden />
          </span>
          <h2 id="upcoming-h" className="font-semibold">
            Upcoming visits <span className="font-normal text-muted-foreground">({upcoming.length})</span>
          </h2>
        </div>
                {upcoming.length ? <div className="mt-3"><VisitList visits={upcoming} listId="clinic-patient-upcoming" label="Upcoming visits" /></div> : <p className="mt-2 text-sm text-muted-foreground">Nothing booked right now.</p>}
      </section>

      <section className="uv-panel flex flex-col p-4 sm:p-5" aria-labelledby="past-h">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-teal-soft text-hue-teal">
            <ClipboardList className="size-4" aria-hidden />
          </span>
          <h2 id="past-h" className="font-semibold">
            Visit history <span className="font-normal text-muted-foreground">({past.length})</span>
          </h2>
        </div>
        {past.length ? (
                    <div className="mt-3">
            <VisitList visits={past} listId="clinic-patient-visits" label="Visit history" />
          </div>
        ) : (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <UserX className="size-4" aria-hidden /> No past visits yet.
          </p>
        )}
      </section>
    </div>
  );
}

export default function RegistryPatientPage({ params }: { params: Promise<{ key: string }> }) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
      <Content params={params} />
    </Suspense>
  );
}
