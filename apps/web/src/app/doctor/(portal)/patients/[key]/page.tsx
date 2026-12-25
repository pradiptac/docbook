import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  History,
  House,
  Mail,
  Phone,
  Pill,
  ShieldCheck,
  Stethoscope,
  TriangleAlert,
  UserX,
  Users,
  Video,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { doctorChildHealth, doctorCycle, doctorPregnancy, getMyPatient, getPatientBook, listCareVitals, patientProgress, type MyPatientDetail } from "@docbook/business-logic";
import { ChildHealthBoard } from "@/components/child/child-health-board";
import { DoctorLifeStage } from "@/components/life-stage/doctor-life-stage";
import { PatientProgressPanel } from "@/components/doctor-tools/patient-progress-panel";
import { PatientBookCard } from "@/components/doctor-tools/patient-book-card";
import { requireActingDoctorPage } from "@/lib/acting-doctor";
import { formatDateKey, formatIstDateTime } from "@/lib/format-ist";
import { CareVitalsPanel } from "@/components/clinical/care-vitals-panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { EntityAvatar } from "@/components/admin/people-ui";

type Visit = MyPatientDetail["past"][number];

const when = (iso: string) => formatIstDateTime(iso);
const dateOnly = (ymd: string) => formatDateKey(ymd);

const MODALITY = {
  TELEMEDICINE: { label: "Video", icon: Video, tone: "bg-hue-sky-soft text-hue-sky" },
  HOME_VISIT: { label: "Home visit", icon: House, tone: "bg-hue-peach-soft text-hue-peach" },
  IN_PERSON: { label: "In clinic", icon: Stethoscope, tone: "bg-hue-teal-soft text-hue-teal" },
} as const;
const modalityOf = (m: string) => MODALITY[m as keyof typeof MODALITY] ?? MODALITY.IN_PERSON;

const RELATION: Record<string, string> = { SELF: "Self", PARENT: "Parent", SPOUSE: "Spouse", CHILD: "Child", OTHER: "Family" };

function Fact({ icon: Icon, tone, label, value }: { icon: typeof Phone; tone: string; label: string; value: React.ReactNode }) {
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

function VisitRow({ v, open, clinical }: { v: Visit; open: boolean; clinical: boolean }) {
  const look = modalityOf(v.modality);
  const Icon = look.icon;
  const notes = !clinical ? [] : [
    v.chiefComplaint ? ["Complaint", v.chiefComplaint] : null,
    v.assessment ? ["Assessment", v.assessment] : null,
    v.plan ? ["Plan", v.plan] : null,
  ].filter(Boolean) as [string, string][];
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${look.tone}`} title={look.label}>
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-sm font-medium tabular-nums">{when(v.at)}</p>
          <p className="truncate text-xs text-muted-foreground">
            {look.label}
            {v.place ? ` · ${v.place}` : ""}
            {v.token != null ? ` · Token ${v.token}` : ""}
          </p>
        </div>
        <StatusBadge status={v.status} />
        {open && clinical ? (
          <Link href={`/doctor/consult/${v.id}`} className="uv-btn-secondary h-8 px-3 text-xs">
            Open visit
          </Link>
        ) : null}
      </div>
      {clinical && v.symptoms ? (
        <p className="ml-12 text-sm">
          <span className="text-muted-foreground">Reported: </span>
          {v.symptoms}
        </p>
      ) : null}
      {notes.length ? (
        <dl className="ml-12 grid gap-1 text-sm sm:grid-cols-[7rem_1fr]">
          {notes.map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="whitespace-pre-line">{val}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {clinical && v.medicines.length ? (
        <p className="ml-12 flex flex-wrap items-center gap-1.5 text-xs">
          <Pill className="size-3.5 text-hue-rose" aria-hidden />
          {v.medicines.map((m, i) => (
            <span key={`${m}-${i}`} className="rounded-full bg-hue-rose-soft px-2 py-0.5 text-hue-rose">
              {m}
            </span>
          ))}
        </p>
      ) : null}
    </li>
  );
}

async function Content({ params }: { params: Promise<{ key: string }> }) {
  const { key: raw } = await params;
  const key = decodeURIComponent(raw);
  const acting = await requireActingDoctorPage(`/doctor/patients/${raw}`, "patients");
  // Assistants help with the desk work; clinical notes stay with the doctor.
  const clinical = acting.as === "doctor";
  const p = await getMyPatient(prisma, acting.doctorUserId, key).catch(() => null);
  if (!p) notFound();
  const vitals = await listCareVitals(prisma, acting.actorUserId, "doctor", key).catch(() => []);
  // Progress over time is clinical: the doctor sees it, assistants do not.
  const progress = clinical ? await patientProgress(prisma, acting.doctorUserId, key).catch(() => null) : null;
  // Plan E2: the doctor's private tags and note.
  const book = clinical ? await getPatientBook(prisma, acting.doctorUserId, key).catch(() => null) : null;
  // Plan F1: growth chart, milestones and vaccines when the patient is a child.
  const child = clinical ? await doctorChildHealth(prisma, acting.doctorUserId, key).catch(() => null) : null;
  // Plan F2: an active pregnancy the family follows, and her cycle if she shares it.
  const pregnancy = clinical ? await doctorPregnancy(prisma, acting.doctorUserId, key).catch(() => null) : null;
  const cycle = clinical ? await doctorCycle(prisma, acting.doctorUserId, key).catch(() => null) : null;

  const who = [
    p.relationship && p.relationship !== "SELF" ? RELATION[p.relationship] : null,
    p.age != null ? `${p.age} yrs` : null,
    p.bookedBy ? `booked by ${p.bookedBy}` : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/doctor/patients" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> My patients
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
            label="Visits with you"
            value={`${p.completed} completed${p.noShows ? ` · ${p.noShows} missed` : ""}`}
          />
          <Fact
            icon={ShieldCheck}
            tone="bg-hue-lavender-soft text-hue-lavender"
            label="ABHA"
            value={p.abhaLinked ? "Linked" : "Not linked"}
          />
        </div>
        {p.allergies || (clinical && p.currentMedicines) ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {p.allergies ? (
              <div className="flex items-start gap-3 rounded-xl bg-hue-amber-soft p-3 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
                <p>
                  <span className="font-semibold">Allergies: </span>
                  {p.allergies}
                </p>
              </div>
            ) : null}
            {clinical && p.currentMedicines ? (
              <div className="flex items-start gap-3 rounded-xl bg-hue-rose-soft p-3 text-sm">
                <Pill className="mt-0.5 size-4 shrink-0 text-hue-rose" aria-hidden />
                <p>
                  <span className="font-semibold">Current medicines: </span>
                  {p.currentMedicines}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </header>

      {book ? <PatientBookCard patientKey={key} initial={book} /> : null}

      {child ? (
        <section className="flex flex-col gap-3" aria-labelledby="child-h">
          <h2 id="child-h" className="font-heading text-lg font-medium">
            Child health · {child.age}
          </h2>
          <ChildHealthBoard initial={child} mode="doctor" patientKey={key} />
        </section>
      ) : null}

      <DoctorLifeStage pregnancy={pregnancy} cycle={cycle} />

      {progress ? <PatientProgressPanel progress={progress} /> : null}

      <CareVitalsPanel endpoint={`/api/v1/doctors/me/patients/${encodeURIComponent(key)}/vitals`} initial={vitals} />

      <section className="uv-panel flex flex-col p-4 sm:p-5" aria-labelledby="upcoming-h">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
            <CalendarClock className="size-4" aria-hidden />
          </span>
          <h2 id="upcoming-h" className="font-semibold">
            Upcoming visits <span className="font-normal text-muted-foreground">({p.upcoming.length})</span>
          </h2>
        </div>
        {p.upcoming.length ? (
          <ul className="divide-y divide-border">
            {p.upcoming.map((v) => (
              <VisitRow key={v.id} v={v} open clinical={clinical} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Nothing booked right now.</p>
        )}
      </section>

      {p.followUps.length ? (
        <section className="uv-panel flex flex-col gap-2 p-4 sm:p-5" aria-labelledby="fu-h">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-amber-soft text-hue-amber">
              <CalendarCheck className="size-4" aria-hidden />
            </span>
            <h2 id="fu-h" className="font-semibold">Follow-ups</h2>
          </div>
          <ul className="flex flex-col gap-1 text-sm">
            {p.followUps.map((f) => (
              <li key={f.dueDate + (f.note ?? "")}>
                Due {dateOnly(f.dueDate)}
                {f.note ? <span className="text-muted-foreground"> · {f.note}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="uv-panel flex flex-col p-4 sm:p-5" aria-labelledby="past-h">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-teal-soft text-hue-teal">
            <ClipboardList className="size-4" aria-hidden />
          </span>
          <h2 id="past-h" className="font-semibold">
            Visit history <span className="font-normal text-muted-foreground">({p.past.length})</span>
          </h2>
        </div>
        {p.past.length ? (
          <ul className="divide-y divide-border">
            {p.past.map((v) => (
              <VisitRow key={v.id} v={v} open={v.status === "COMPLETED"} clinical={clinical} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            {p.upcoming.length ? <Users className="size-4" aria-hidden /> : <UserX className="size-4" aria-hidden />}
            {p.upcoming.length ? "First visit with you is coming up." : "No past visits yet."}
          </p>
        )}
      </section>
    </div>
  );
}

export default function DoctorPatientPage({ params }: { params: Promise<{ key: string }> }) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
      <Content params={params} />
    </Suspense>
  );
}
