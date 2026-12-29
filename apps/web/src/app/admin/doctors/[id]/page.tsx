import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  File,
  FileImage,
  FileText,
  FolderOpen,
  IndianRupee,
  MapPin,
  Star,
  UserRound,
  BriefcaseMedical,
  type LucideIcon,
} from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  getAdminDoctor,
  getDoctorProfileExtras,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import {
  ChipList,
  EntityAvatar,
  Money,
  PeopleStatus,
} from "@/components/admin/people-ui";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { HUE_TILE, hueFor, type Hue } from "@/lib/hues";
import { fmtDate, humanizeEnum } from "@/lib/status";
import { cn } from "@/lib/utils";
import { formatFeePaise, formatIstDateTime } from "@/lib/format-ist";
import { DoctorProfileForm } from "./doctor-profile-form";
import { DoctorSuspendButton } from "./doctor-actions";
import { WeeklyScheduleView } from "@/components/schedule/weekly-schedule-view";
import { cleanSlots } from "@/lib/schedule";
import { ProfileDetailsEditor } from "@/components/doctor/profile-details-editor";

const TABS = [
  "profile",
  "details",
  "clinics",
  "availability",
  "appointments",
  "documents",
] as const;
type Tab = (typeof TABS)[number];

/** Icon and hue per tab; the active tab is underlined and tinted in its hue. */
const TAB_LOOK: Record<Tab, { icon: LucideIcon; hue: Hue }> = {
  profile: { icon: UserRound, hue: "teal" },
  details: { icon: ClipboardList, hue: "sky" },
  clinics: { icon: Building2, hue: "lavender" },
  availability: { icon: CalendarClock, hue: "mint" },
  appointments: { icon: CalendarCheck, hue: "amber" },
  documents: { icon: FolderOpen, hue: "peach" },
};

const CLINIC_COLUMNS: DataListColumn[] = [
  { id: "clinic", header: "Clinic" },
  { id: "branch", header: "Branch" },
  { id: "city", header: "City" },
  { id: "type", header: "Type" },
  { id: "department", header: "Department" },
  { id: "status", header: "Status" },
];

const APPOINTMENT_COLUMNS: DataListColumn[] = [
  { id: "when", header: "When" },
  { id: "patient", header: "Patient" },
  { id: "where", header: "Where" },
  { id: "status", header: "Status" },
];

const DOCUMENT_COLUMNS: DataListColumn[] = [
  { id: "file", header: "File" },
  { id: "type", header: "Type" },
  { id: "format", header: "Format" },
  { id: "size", header: "Size", align: "right" },
  { id: "added", header: "Added" },
];

/** Literal classes so Tailwind keeps them. */
const HUE_UNDERLINE: Record<Hue, string> = {
  teal: "border-hue-teal text-hue-teal",
  sky: "border-hue-sky text-hue-sky",
  lavender: "border-hue-lavender text-hue-lavender",
  peach: "border-hue-peach text-hue-peach",
  mint: "border-hue-mint text-hue-mint",
  amber: "border-hue-amber text-hue-amber",
  rose: "border-hue-rose text-hue-rose",
};

/** Icon tile on the left, label and value on the right. */
function QuickFact({
  icon: Icon,
  hue,
  label,
  children,
}: {
  icon: LucideIcon;
  hue: Hue;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-[10px] border border-border bg-card p-3">
      <span
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-lg",
          HUE_TILE[hue],
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums">{children}</p>
      </div>
    </div>
  );
}

/** PDF → rose, image → sky, anything else → lavender. */
function fileLook(contentType: string, fileName: string): { icon: LucideIcon; hue: Hue; label: string } {
  const lower = fileName.toLowerCase();
  if (contentType === "application/pdf" || lower.endsWith(".pdf")) {
    return { icon: FileText, hue: "rose", label: "PDF" };
  }
  if (contentType.startsWith("image/")) {
    return { icon: FileImage, hue: "sky", label: "Image" };
  }
  return { icon: File, hue: "lavender", label: "File" };
}

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${(bytes / 1024).toFixed(1)} KB`;
}

function parseTab(raw: string | string[] | undefined): Tab {
  const v = typeof raw === "string" ? raw : undefined;
  return TABS.includes(v as Tab) ? (v as Tab) : "profile";
}

/** Latest appointments and a per-status count, for the appointments tab. */
async function loadRecentAppointments(doctorProfileId: string) {
  const [rows, groups] = await Promise.all([
    prisma.appointment.findMany({
      where: { doctorProfileId },
      orderBy: { startsAt: "desc" },
      take: 1000,
      select: {
        id: true,
        startsAt: true,
        status: true,
        modality: true,
        patient: { select: { name: true } },
        familyMember: { select: { fullName: true } },
        clinicBranch: { select: { name: true } },
      },
    }),
    prisma.appointment.groupBy({
      by: ["status"],
      where: { doctorProfileId },
      _count: { _all: true },
    }),
  ]);
  const byStatus = groups
    .map((g) => ({ status: g.status as string, count: g._count._all }))
    .sort((a, b) => b.count - a.count);
  return { rows, byStatus };
}

async function Content({
  id,
  searchParams,
}: {
  id: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/admin/doctors/${id}`);
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  let doctor;
  try {
    doctor = await getAdminDoctor(prisma, id);
  } catch (e) {
    if (e instanceof AuthorizationError && e.status === 404) notFound();
    throw e;
  }

  const sp = await searchParams;
  const tab = parseTab(sp.tab);
  const name = doctor.displayName ?? doctor.user.name;
  const specialityNames = doctor.specialities.map((s) => s.speciality.name);
  const recent =
    tab === "appointments" ? await loadRecentAppointments(doctor.id) : null;

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="uv-label">Super Admin · Doctors</p>
          <Link
            href="/admin/doctors"
            className="w-fit text-sm text-muted-foreground hover:underline"
          >
            ← Back to doctors
          </Link>
        </div>
        <div className="uv-panel flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <EntityAvatar
                name={name}
                kind="doctor"
                size="lg"
                src={
                  doctor.photoObjectKey && doctor.verificationStatus === "APPROVED"
                    ? `/api/v1/doctors/${encodeURIComponent(doctor.slug)}/photo`
                    : null
                }
              />
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                    {name}
                  </h1>
                  <PeopleStatus status={doctor.verificationStatus} />
                </div>
                <p className="text-sm break-all text-muted-foreground">
                  /{doctor.slug} · {doctor.user.email}
                  {doctor.user.phone ? ` · ${doctor.user.phone}` : ""}
                </p>
                {specialityNames.length ? (
                  <ChipList items={specialityNames} max={4} />
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/admin/appointments?doctorId=${doctor.id}`}
                className="uv-btn-secondary h-10 px-3 text-sm"
              >
                View appointments
              </Link>
              <Link
                href={`/doctor/${doctor.slug}`}
                className="uv-btn-secondary h-10 px-3 text-sm"
                target="_blank"
                rel="noreferrer"
              >
                Open public
              </Link>
              <DoctorSuspendButton
                id={doctor.id}
                status={doctor.verificationStatus}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {doctor.yearsExperience != null ? (
              <QuickFact icon={BriefcaseMedical} hue="teal" label="Experience">
                {doctor.yearsExperience} {doctor.yearsExperience === 1 ? "year" : "years"}
              </QuickFact>
            ) : null}
            {doctor.consultationFeePaise != null ? (
              <QuickFact icon={IndianRupee} hue="amber" label="Consultation fee">
                <Money paise={doctor.consultationFeePaise} />
              </QuickFact>
            ) : null}
            {doctor.averageRating != null && doctor.reviewCount > 0 ? (
              <QuickFact icon={Star} hue="peach" label="Rating">
                {doctor.averageRating.toFixed(1)}{" "}
                <span className="font-normal text-muted-foreground">
                  ({doctor.reviewCount} {doctor.reviewCount === 1 ? "review" : "reviews"})
                </span>
              </QuickFact>
            ) : null}
            <QuickFact icon={CalendarCheck} hue="sky" label="Total appointments">
              {doctor._count.appointments}
            </QuickFact>
          </div>
        </div>
      </div>

      <nav
        aria-label="Doctor sections"
        className="uv-fade-up-delay mt-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border"
      >
        {TABS.map((t) => {
          const look = TAB_LOOK[t];
          const Icon = look.icon;
          const on = tab === t;
          return (
            <Link
              key={t}
              href={`/admin/doctors/${doctor.id}?tab=${t}`}
              aria-current={on ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                on
                  ? cn("font-medium", HUE_UNDERLINE[look.hue])
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "inline-flex size-6 items-center justify-center rounded-md",
                  HUE_TILE[look.hue],
                )}
              >
                <Icon className="size-3.5" aria-hidden />
              </span>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Link>
          );
        })}
      </nav>

      <section className="uv-fade-up-delay mt-6">
        {tab === "profile" ? (
          <div className="flex flex-col gap-6">
            <dl className="uv-panel grid gap-3 p-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="uv-label">User</dt>
                <dd>
                  {doctor.user.name} ({doctor.user.id})
                </dd>
              </div>
              <div>
                <dt className="uv-label">Specialities</dt>
                <dd>
                  {doctor.specialities.length
                    ? doctor.specialities
                        .map((s) => s.speciality.name)
                        .join(", ")
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="uv-label">Registration</dt>
                <dd>
                  {doctor.registrationNumber
                    ? `${doctor.registrationCouncil ?? ""} · ${doctor.registrationNumber}${
                        doctor.registrationYear
                          ? ` (${doctor.registrationYear})`
                          : ""
                      }`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="uv-label">Fee</dt>
                <dd>
                  {formatFeePaise(doctor.consultationFeePaise) ?? "—"}
                  {doctor.offersTelemedicine ? " · telemedicine" : ""}
                </dd>
              </div>
              <div>
                <dt className="uv-label">Appointments</dt>
                <dd>{doctor._count.appointments}</dd>
              </div>
              <div>
                <dt className="uv-label">Created</dt>
                <dd>{fmtDate(doctor.createdAt)}</dd>
              </div>
            </dl>
            <DoctorProfileForm
              id={doctor.id}
              initial={{
                displayName: doctor.displayName ?? doctor.user.name,
                gender: doctor.gender,
                bio: doctor.bio ?? "",
                registrationCouncil: doctor.registrationCouncil ?? "",
                registrationNumber: doctor.registrationNumber ?? "",
                registrationYear:
                  doctor.registrationYear != null
                    ? String(doctor.registrationYear)
                    : "",
                yearsExperience:
                  doctor.yearsExperience != null
                    ? String(doctor.yearsExperience)
                    : "0",
                languages: doctor.languages.join(", "),
                consultationFeePaise:
                  doctor.consultationFeePaise != null
                    ? String(doctor.consultationFeePaise)
                    : "",
                followUpFeePaise:
                  doctor.followUpFeePaise != null
                    ? String(doctor.followUpFeePaise)
                    : "",
                appointmentDurationMin:
                  doctor.appointmentDurationMin != null
                    ? String(doctor.appointmentDurationMin)
                    : "",
                offersTelemedicine: doctor.offersTelemedicine,
                slug: doctor.slug,
              }}
            />
          </div>
        ) : null}

        {tab === "details" ? (
          <ProfileDetailsEditor
            endpoint={`/api/v1/admin/doctors/${encodeURIComponent(doctor.id)}/profile-details`}
            initial={await getDoctorProfileExtras(prisma, doctor.id)}
          />
        ) : null}

        {tab === "clinics" ? (
          doctor.associations.length === 0 ? (
            <div className="uv-panel flex items-center gap-3 p-5">
              <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-lg", HUE_TILE.lavender)}>
                <Building2 className="size-4" aria-hidden />
              </span>
              <p className="text-sm text-muted-foreground">
                No clinic associations.
              </p>
            </div>
          ) : (
            <DataList
              listId="admin-doctor-clinics"
              label="Clinics"
              columns={CLINIC_COLUMNS}
              cardsClassName="grid gap-3 md:grid-cols-2"
              rows={doctor.associations.map((a) => ({
                id: a.id,
                cells: {
                  clinic: {
                    v: a.clinic.name,
                    node: (
                      <Link href={`/admin/clinics/${a.clinic.id}`} className="font-medium hover:underline">
                        {a.clinic.name}
                      </Link>
                    ),
                  },
                  branch: { v: a.branch.name },
                  city: { v: a.branch.city },
                  type: { v: humanizeEnum(a.type) },
                  department: { v: a.department?.name ?? a.roomLabel },
                  status: { v: humanizeEnum(a.status), node: <PeopleStatus status={a.status} /> },
                },
                card: (
                  <div className="flex h-full min-w-0 items-start gap-3 rounded-[10px] border border-border bg-card p-4">
                  <EntityAvatar name={a.clinic.name} kind="clinic" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/admin/clinics/${a.clinic.id}`}
                        className="min-w-0 truncate font-medium hover:underline"
                      >
                        {a.clinic.name}
                      </Link>
                      <PeopleStatus status={a.status} />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Badge tone={hueFor(a.branch.name)} className="gap-1">
                        <MapPin className="size-3" aria-hidden />
                        {a.branch.name}
                        {a.branch.city ? ` · ${a.branch.city}` : ""}
                      </Badge>
                      <Badge tone="neutral">{humanizeEnum(a.type)}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Department: {a.department?.name ?? a.roomLabel ?? "—"}
                    </p>
                  </div>
                  </div>
                ),
              }))}
            />
          )
        ) : null}

        {tab === "availability" ? (
          <div className="uv-panel flex flex-col gap-3 p-5">
            <h2 className="font-heading text-lg font-medium">
              Weekly availability
            </h2>
            <WeeklyScheduleView
              series={[
                {
                  id: "own",
                  label: "Own chamber",
                  slots: cleanSlots(doctor.weeklyAvailability),
                },
                ...doctor.associations
                  .filter((a) => a.status === "ACTIVE" || a.schedules.length > 0)
                  .map((a) => ({
                    id: a.id,
                    label: `${a.clinic.name} · ${a.branch.name}`,
                    slots: cleanSlots(a.schedules[0]?.weeklyAvailability),
                  })),
              ]}
            />
            <p className="text-xs text-muted-foreground">
              Own chamber hours are set by the doctor in Settings → Schedule.
              {doctor.associations.length
                ? " Clinic hours are set by each clinic for this doctor and apply to bookings at that branch."
                : " This doctor is not linked to any clinic."}{" "}
              Leave and one-off changes are under schedule exceptions.
            </p>
            <details className="text-xs">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Raw data</summary>
              <pre className="mt-2 overflow-x-auto rounded-[8px] bg-foreground/[.04] p-3">
                {JSON.stringify(doctor.weeklyAvailability ?? [], null, 2)}
              </pre>
            </details>
          </div>
        ) : null}

        {tab === "appointments" ? (
          <div className="uv-panel flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-lg", HUE_TILE.amber)}>
                  <CalendarCheck className="size-4" aria-hidden />
                </span>
                <p className="text-sm text-muted-foreground">
                  {doctor._count.appointments} appointment
                  {doctor._count.appointments === 1 ? "" : "s"} on record.
                </p>
              </div>
              <Link
                href={`/admin/appointments?doctorId=${doctor.id}`}
                className="uv-btn-primary h-10 w-fit px-4 text-sm"
              >
                Open appointments filtered by this doctor
              </Link>
            </div>
            {recent && recent.byStatus.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {recent.byStatus.map((g) => (
                  <StatusBadge
                    key={g.status}
                    status={g.status}
                    label={`${humanizeEnum(g.status)} · ${g.count}`}
                  />
                ))}
              </div>
            ) : null}
            {recent && recent.rows.length > 0 ? (
              <div className="flex flex-col gap-2">
                <DataList
                  listId="admin-doctor-appointments"
                  label="Appointments"
                  columns={APPOINTMENT_COLUMNS}
                  rows={recent.rows.map((ap) => ({
                    id: ap.id,
                    cells: {
                      when: {
                        v: formatIstDateTime(ap.startsAt),
                        sort: ap.startsAt.getTime(),
                        node: <span className="whitespace-nowrap">{formatIstDateTime(ap.startsAt)}</span>,
                      },
                      patient: { v: ap.familyMember?.fullName ?? ap.patient.name },
                      where: { v: ap.clinicBranch?.name ?? humanizeEnum(ap.modality) },
                      status: { v: humanizeEnum(ap.status), node: <StatusBadge status={ap.status} /> },
                    },
                  }))}
                />
                <p className="text-xs text-muted-foreground">
                  Latest {recent.rows.length} by appointment time.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === "documents" ? (
          doctor.documents.length === 0 ? (
            <div className="uv-panel flex items-center gap-3 p-5">
              <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-lg", HUE_TILE.peach)}>
                <FolderOpen className="size-4" aria-hidden />
              </span>
              <p className="text-sm text-muted-foreground">No documents.</p>
            </div>
          ) : (
            <DataList
              listId="admin-doctor-documents"
              label="Documents"
              columns={DOCUMENT_COLUMNS}
              cardsClassName="grid gap-3 md:grid-cols-2"
              rows={doctor.documents.map((d) => {
                const look = fileLook(d.contentType, d.fileName);
                const Icon = look.icon;
                return {
                  id: d.id,
                  cells: {
                    file: { v: d.fileName },
                    type: { v: humanizeEnum(d.type) },
                    format: { v: look.label },
                    size: { v: formatSize(d.sizeBytes), sort: d.sizeBytes },
                    added: { v: fmtDate(d.createdAt), sort: d.createdAt.getTime() },
                  },
                  card: (
                    <div className="flex h-full min-w-0 items-center gap-3 rounded-[10px] border border-border bg-card p-3">
                      <span
                        title={look.label}
                        className={cn(
                          "inline-flex size-10 shrink-0 items-center justify-center rounded-lg",
                          HUE_TILE[look.hue],
                        )}
                      >
                        <Icon className="size-5" aria-hidden />
                        <span className="sr-only">{look.label}</span>
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <p className="truncate text-sm font-medium" title={d.fileName}>
                          {d.fileName}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <Badge tone={hueFor(d.type)}>{humanizeEnum(d.type)}</Badge>
                          <span>{formatSize(d.sizeBytes)}</span>
                          <span>· {fmtDate(d.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  ),
                };
              })}
            />
          )
        ) : null}
      </section>
    </>
  );
}

export default function AdminDoctorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">Loading doctor…</p>
      }
    >
      <DoctorDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function DoctorDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  return <Content id={id} searchParams={searchParams} />;
}
