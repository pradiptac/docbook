import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import {
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Clock,
  FileText,
  Info,
  Mail,
  MailPlus,
  MapPin,
  Phone,
  Receipt,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  getAdminClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import {
  ChipList,
  EntityAvatar,
  PeopleStatus,
  RelativeDate,
  RoleChips,
} from "@/components/admin/people-ui";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/ui/kpi-card";
import { WeeklyScheduleView } from "@/components/schedule/weekly-schedule-view";
import { HUE_INK, HUE_TILE, hueFor, type Hue } from "@/lib/hues";
import { cleanSlots } from "@/lib/schedule";
import { fmtDate, humanizeEnum } from "@/lib/status";
import { cn } from "@/lib/utils";
import { ClinicOverviewForm } from "./clinic-overview-form";
import {
  FacilityChip,
  InfoTile,
  currentTime,
  fileLook,
  hoursSummary,
} from "../clinic-ui";

const TABS = [
  "overview",
  "doctors",
  "staff",
  "appointments",
  "documents",
] as const;
type Tab = (typeof TABS)[number];

const TAB_LOOK: Record<Tab, { icon: LucideIcon; hue: Hue }> = {
  overview: { icon: Info, hue: "lavender" },
  doctors: { icon: Stethoscope, hue: "teal" },
  staff: { icon: Users, hue: "mint" },
  appointments: { icon: CalendarDays, hue: "amber" },
  documents: { icon: FileText, hue: "peach" },
};

/** Active-tab underline, literal so Tailwind keeps the classes. */
const TAB_BORDER: Record<Hue, string> = {
  teal: "border-hue-teal",
  sky: "border-hue-sky",
  lavender: "border-hue-lavender",
  peach: "border-hue-peach",
  mint: "border-hue-mint",
  amber: "border-hue-amber",
  rose: "border-hue-rose",
};

/** Membership role → the user-role key RoleChips colours. */
const MEMBER_ROLE: Record<string, string> = {
  OWNER: "CLINIC_OWNER",
  STAFF: "CLINIC_STAFF",
};

const BRANCH_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Branch" },
  { id: "address", header: "Address" },
  { id: "city", header: "City" },
  { id: "phone", header: "Phone" },
  { id: "hours", header: "OPD hours" },
  { id: "primary", header: "Primary" },
  { id: "active", header: "Active" },
];

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "doctor", header: "Doctor" },
  { id: "specialities", header: "Specialities" },
  { id: "branch", header: "Branch" },
  { id: "type", header: "Type" },
  { id: "status", header: "Status" },
  { id: "actions", header: "Hours", actions: true },
];

const STAFF_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "email", header: "Email" },
  { id: "phone", header: "Phone" },
  { id: "role", header: "Role" },
  { id: "joined", header: "Joined" },
];

const INVITE_COLUMNS: DataListColumn[] = [
  { id: "email", header: "Email" },
  { id: "role", header: "Role" },
  { id: "status", header: "Status" },
  { id: "expires", header: "Expires" },
];

const DOCUMENT_COLUMNS: DataListColumn[] = [
  { id: "file", header: "File" },
  { id: "type", header: "Type" },
  { id: "format", header: "Format" },
  { id: "access", header: "Access" },
  { id: "size", header: "Size (KB)", align: "right" },
  { id: "uploaded", header: "Uploaded" },
];

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** First instant of the current calendar month in India time. */
function istMonthStart(now: number): Date {
  const ist = new Date(now + IST_OFFSET_MS);
  return new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST_OFFSET_MS,
  );
}

function parseTab(raw: string | string[] | undefined): Tab {
  const v = typeof raw === "string" ? raw : undefined;
  return TABS.includes(v as Tab) ? (v as Tab) : "overview";
}

function EmptyCard({
  icon: Icon,
  hue,
  children,
}: {
  icon: LucideIcon;
  hue: Hue;
  children: ReactNode;
}) {
  return (
    <div className="uv-panel flex items-center gap-3 p-5">
      <span
        className={cn(
          "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
          HUE_TILE[hue],
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

async function Content({
  id,
  searchParams,
}: {
  id: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/admin/clinics/${id}`);
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  let clinic;
  try {
    clinic = await getAdminClinic(prisma, id);
  } catch (e) {
    if (e instanceof AuthorizationError && e.status === 404) notFound();
    throw e;
  }

  const sp = await searchParams;
  const tab = parseTab(sp.tab);
  const primary =
    clinic.branches.find((b) => b.isPrimary) ?? clinic.branches[0];

  await connection();
  const now = currentTime();
  const appointmentsThisMonth = await prisma.appointment.count({
    where: {
      clinicBranchId: { in: clinic.branches.map((b) => b.id) },
      startsAt: { gte: istMonthStart(now) },
    },
  });

  const branchHours = clinic.branches.map((b) => ({
    id: b.id,
    label: b.name,
    slots: cleanSlots(b.operatingHours),
  }));
  const doctorHours = clinic.associations
    .filter((a) => a.status === "ACTIVE")
    .map((a) => ({
      id: a.id,
      label: `${a.doctor.displayName ?? a.doctor.slug} · ${a.branch.name}`,
      slots: cleanSlots(a.schedules[0]?.weeklyAvailability),
    }));

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-3">
        <Link
          href="/admin/clinics"
          className="w-fit text-sm text-muted-foreground hover:underline"
        >
          ← Back to clinics
        </Link>
        <div className="uv-panel flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-center gap-4">
            <EntityAvatar name={clinic.name} kind="clinic" size="lg" />
            <div className="flex min-w-0 flex-col gap-1.5">
              <p className="uv-label">Super Admin · Clinics</p>
              <h1 className="font-heading text-2xl font-semibold tracking-tight break-words sm:text-3xl">
                {clinic.name}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5">
                <FacilityChip type={clinic.facilityType} />
                <PeopleStatus status={clinic.verificationStatus} />
                {primary ? (
                  <Badge tone={hueFor(primary.city)} className="h-6 gap-1 px-2">
                    <MapPin className="size-3.5" aria-hidden />
                    {primary.city}, {primary.state}
                  </Badge>
                ) : null}
              </div>
              <p className="truncate text-xs text-muted-foreground">
                /{clinic.slug}
                {clinic.legalName ? ` · ${clinic.legalName}` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/admin/appointments?clinicId=${clinic.id}`}
              className="uv-btn-secondary h-10 px-3 text-sm"
            >
              View appointments
            </Link>
            <Link
              href={`/clinic/${clinic.slug}`}
              className="uv-btn-secondary h-10 px-3 text-sm"
              target="_blank"
              rel="noreferrer"
            >
              Open public
            </Link>
          </div>
        </div>
      </div>

      <div className="uv-fade-up-delay grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Branches"
          value={clinic.branches.length}
          icon={<MapPin />}
          tone="peach"
        />
        <KpiCard
          label="Registered doctors"
          value={clinic.registeredDoctors}
          hint="Active associations"
          icon={<Stethoscope />}
          tone="teal"
        />
        <KpiCard
          label="Staff"
          value={clinic.memberships.length}
          hint={
            clinic.invitations.length
              ? `${clinic.invitations.length} invite${clinic.invitations.length === 1 ? "" : "s"} pending`
              : undefined
          }
          icon={<Users />}
          tone="mint"
        />
        <KpiCard
          label="Appointments this month"
          value={appointmentsThisMonth}
          hint={`${clinic.appointmentsLast30Days} in the last 30 days`}
          icon={<CalendarDays />}
          tone="amber"
        />
      </div>

      <nav
        aria-label="Clinic sections"
        className="uv-fade-up-delay flex gap-1 overflow-x-auto overflow-y-hidden border-b border-border pb-px"
      >
        {TABS.map((t) => {
          const look = TAB_LOOK[t];
          const Icon = look.icon;
          const on = tab === t;
          return (
            <Link
              key={t}
              href={`/admin/clinics/${clinic.id}?tab=${t}`}
              aria-current={on ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm",
                on
                  ? cn("font-medium", TAB_BORDER[look.hue], HUE_INK[look.hue])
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

      <section className="uv-fade-up-delay">
        {tab === "overview" ? (
          <div className="flex flex-col gap-6">
            <div className="uv-panel grid gap-4 p-5 sm:grid-cols-2">
              <InfoTile icon={Mail} hue="sky" label="Contact">
                {clinic.contactEmail ?? "—"}
                {clinic.contactPhone ? ` · ${clinic.contactPhone}` : ""}
              </InfoTile>
              <InfoTile icon={CalendarDays} hue="amber" label="Appointments (30d)">
                {clinic.appointmentsLast30Days}
              </InfoTile>
              <InfoTile icon={Receipt} hue="peach" label="GSTIN">
                {clinic.gstin ?? "—"}
              </InfoTile>
              <InfoTile icon={CalendarPlus} hue="lavender" label="Created">
                {fmtDate(clinic.createdAt)}{" "}
                <span className="text-xs">
                  (<RelativeDate date={clinic.createdAt} now={now} />)
                </span>
              </InfoTile>
            </div>

            <div className="flex flex-col gap-3">
              <h2 className="font-heading text-lg font-medium">Branches</h2>
              {clinic.branches.length === 0 ? (
                <EmptyCard icon={MapPin} hue="peach">
                  No branches yet.
                </EmptyCard>
              ) : (
                <DataList
                  listId="admin-clinic-branches"
                  label="Branches"
                  columns={BRANCH_COLUMNS}
                  cardsClassName="grid grid-cols-1 gap-3 md:grid-cols-2"
                  rows={clinic.branches.map((b, i) => {
                    const hours = hoursSummary(branchHours[i]!.slots);
                    return {
                      id: b.id,
                      cells: {
                        name: { v: b.name },
                        address: { v: [b.addressLine1, b.addressLine2, b.pinCode].filter(Boolean).join(", ") },
                        city: { v: `${b.city}, ${b.state}` },
                        phone: { v: b.contactPhone },
                        hours: { v: hours || null },
                        primary: { v: b.isPrimary ? "Yes" : "No" },
                        active: { v: b.isActive ? "Yes" : "No" },
                      },
                      card: (
                        <div className="uv-panel flex h-full gap-3 p-4">
                        <span
                          className={cn(
                            "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
                            HUE_TILE.peach,
                          )}
                        >
                          <MapPin className="size-5" aria-hidden />
                        </span>
                        <div className="flex min-w-0 flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-medium">{b.name}</p>
                            {b.isPrimary ? (
                              <Badge tone="lavender">Primary</Badge>
                            ) : null}
                            {b.isActive ? null : (
                              <Badge tone="muted">Inactive</Badge>
                            )}
                          </div>
                          <p className="text-sm break-words text-muted-foreground">
                            {b.addressLine1}
                            {b.addressLine2 ? `, ${b.addressLine2}` : ""},{" "}
                            {b.city}, {b.state} {b.pinCode}
                          </p>
                          {b.contactPhone ? (
                            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Phone className={cn("size-3.5", HUE_INK.sky)} aria-hidden />
                              {b.contactPhone}
                            </p>
                          ) : null}
                          <p className="inline-flex items-start gap-1.5 text-xs text-muted-foreground">
                            <Clock
                              className={cn("mt-px size-3.5 shrink-0", HUE_INK.mint)}
                              aria-hidden
                            />
                            {hours ? `OPD ${hours}` : "OPD hours not set"}
                          </p>
                        </div>
                        </div>
                      ),
                    };
                  })}
                />
              )}
              {branchHours.some((b) => b.slots.length > 0) ? (
                <div className="uv-panel flex flex-col gap-3 p-5">
                  <h3 className="font-heading text-base font-medium">
                    OPD hours by branch
                  </h3>
                  <WeeklyScheduleView series={branchHours} />
                </div>
              ) : null}
            </div>

            <ClinicOverviewForm
              id={clinic.id}
              initial={{
                facilityType: clinic.facilityType,
                name: clinic.name,
                legalName: clinic.legalName ?? "",
                contactEmail: clinic.contactEmail ?? "",
                contactPhone: clinic.contactPhone ?? "",
                description: clinic.description ?? "",
                websiteUrl: clinic.websiteUrl ?? "",
                gstin: clinic.gstin ?? "",
                registrationNumber: clinic.registrationNumber ?? "",
                slug: clinic.slug,
              }}
            />
          </div>
        ) : null}

        {tab === "doctors" ? (
          <div className="flex flex-col gap-4">
            {clinic.associations.length === 0 ? (
              <EmptyCard icon={Stethoscope} hue="teal">
                No doctor associations.
              </EmptyCard>
            ) : (
              <DataList
                listId="admin-clinic-doctors"
                label="Doctors"
                columns={DOCTOR_COLUMNS}
                cardsClassName="uv-panel divide-y divide-border/60"
                rows={clinic.associations.map((a) => {
                  const name = a.doctor.displayName ?? a.doctor.slug;
                  return {
                    id: a.id,
                    cells: {
                      doctor: {
                        v: name,
                        node: (
                          <Link href={`/admin/doctors/${a.doctor.id}`} className="font-medium hover:underline">
                            {name}
                          </Link>
                        ),
                      },
                      specialities: { v: a.doctor.specialities.map((s) => s.speciality.name).join(", ") || null },
                      branch: { v: [a.branch.name, a.branch.city].filter(Boolean).join(" · ") },
                      type: { v: humanizeEnum(a.type) },
                      status: { v: humanizeEnum(a.status), node: <PeopleStatus status={a.status} /> },
                      actions: {
                        v: null,
                        node: (
                          <Link href={`/admin/doctors/${a.doctor.id}?tab=availability`} className="text-brand hover:underline">
                            Hours
                          </Link>
                        ),
                      },
                    },
                    card: (
                      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                          <EntityAvatar name={name} kind="doctor" />
                          <div className="flex min-w-0 flex-col gap-1">
                            <Link
                              href={`/admin/doctors/${a.doctor.id}`}
                              className="truncate font-medium hover:underline"
                            >
                              {name}
                            </Link>
                            <ChipList
                              items={a.doctor.specialities.map(
                                (s) => s.speciality.name,
                              )}
                              max={2}
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                          <Badge tone={hueFor(a.branch.name)} className="h-6 gap-1 px-2">
                            <MapPin className="size-3.5" aria-hidden />
                            {a.branch.name}
                            {a.branch.city ? ` · ${a.branch.city}` : ""}
                          </Badge>
                          <Badge tone={hueFor(a.type)} className="h-6 px-2">
                            {humanizeEnum(a.type)}
                          </Badge>
                          <PeopleStatus status={a.status} />
                          <Link
                            href={`/admin/doctors/${a.doctor.id}?tab=availability`}
                            className={cn(
                              "inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium hover:underline",
                              HUE_TILE.mint,
                            )}
                          >
                            <CalendarClock className="size-3.5" aria-hidden />
                            Hours
                          </Link>
                        </div>
                      </div>
                    ),
                  };
                })}
              />
            )}
            {doctorHours.length > 0 ? (
              <div className="uv-panel flex flex-col gap-3 p-5">
                <h2 className="font-heading text-lg font-medium">
                  Doctor hours at this clinic
                </h2>
                <WeeklyScheduleView series={doctorHours} />
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === "staff" ? (
          <div className="flex flex-col gap-4">
            <div className="uv-panel flex flex-col gap-3 p-5">
              <h2 className="font-heading text-lg font-medium">Memberships</h2>
              {clinic.memberships.length === 0 ? (
                <p className="text-sm text-muted-foreground">No members.</p>
              ) : (
                <DataList
                  listId="admin-clinic-staff"
                  label="Memberships"
                  columns={STAFF_COLUMNS}
                  cardsClassName="divide-y divide-border/60"
                  rows={clinic.memberships.map((m) => {
                    const role = MEMBER_ROLE[m.role] ?? m.role;
                    return {
                      id: m.id,
                      cells: {
                        name: { v: m.user.name },
                        email: { v: m.user.email },
                        phone: { v: m.user.phone },
                        role: { v: humanizeEnum(role), node: <RoleChips roles={[role]} /> },
                        joined: { v: fmtDate(m.createdAt), sort: m.createdAt.getTime() },
                      },
                      card: (
                        <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex min-w-0 items-center gap-3">
                            <EntityAvatar name={m.user.name} kind="staff" />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{m.user.name}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                {m.user.email}
                                {m.user.phone ? ` · ${m.user.phone}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs sm:justify-end">
                            <RoleChips roles={[MEMBER_ROLE[m.role] ?? m.role]} />
                            <span className="text-muted-foreground">
                              Joined <RelativeDate date={m.createdAt} now={now} />
                            </span>
                          </div>
                        </div>
                      ),
                    };
                  })}
                />
              )}
            </div>
            <div className="uv-panel flex flex-col gap-3 p-5">
              <h2 className="font-heading text-lg font-medium">
                Pending invitations
              </h2>
              {clinic.invitations.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No pending invitations.
                </p>
              ) : (
                <DataList
                  listId="admin-clinic-invitations"
                  label="Pending invitations"
                  columns={INVITE_COLUMNS}
                  cardsClassName="divide-y divide-border/60"
                  rows={clinic.invitations.map((inv) => {
                    const role = MEMBER_ROLE[inv.role] ?? inv.role;
                    return {
                      id: inv.id,
                      cells: {
                        email: { v: inv.email },
                        role: { v: humanizeEnum(role), node: <RoleChips roles={[role]} /> },
                        status: { v: "Invited", node: <PeopleStatus status="INVITED" /> },
                        expires: { v: fmtDate(inv.expiresAt), sort: inv.expiresAt.getTime() },
                      },
                      card: (
                        <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={cn(
                                "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
                                HUE_TILE.sky,
                              )}
                            >
                              <MailPlus className="size-4" aria-hidden />
                            </span>
                            <p className="truncate text-sm">{inv.email}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs sm:justify-end">
                            <RoleChips
                              roles={[MEMBER_ROLE[inv.role] ?? inv.role]}
                            />
                            <PeopleStatus status="INVITED" />
                            <span className="text-muted-foreground">
                              Expires {fmtDate(inv.expiresAt)}
                            </span>
                          </div>
                        </div>
                      ),
                    };
                  })}
                />
              )}
            </div>
          </div>
        ) : null}

        {tab === "appointments" ? (
          <div className="uv-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <InfoTile icon={CalendarDays} hue="amber" label="Appointments">
              {appointmentsThisMonth} this month ·{" "}
              {clinic.appointmentsLast30Days} appointment
              {clinic.appointmentsLast30Days === 1 ? "" : "s"} in the last 30
              days
            </InfoTile>
            <Link
              href={`/admin/appointments?clinicId=${clinic.id}`}
              className="uv-btn-primary h-10 w-fit px-4 text-sm"
            >
              Open appointments filtered by this clinic
            </Link>
          </div>
        ) : null}

        {tab === "documents" ? (
          clinic.documents.length === 0 ? (
            <EmptyCard icon={FileText} hue="peach">
              No documents.
            </EmptyCard>
          ) : (
            <DataList
              listId="admin-clinic-documents"
              label="Documents"
              columns={DOCUMENT_COLUMNS}
              cardsClassName="grid grid-cols-1 gap-3 md:grid-cols-2"
              rows={clinic.documents.map((d) => {
                const look = fileLook(d.contentType, d.fileName);
                const Icon = look.icon;
                return {
                  id: d.id,
                  cells: {
                    file: { v: d.fileName },
                    type: { v: humanizeEnum(d.type) },
                    format: { v: look.label },
                    access: { v: d.isPrivate ? "Private" : "Public" },
                    size: { v: Math.round(d.sizeBytes / 102.4) / 10 },
                    uploaded: { v: fmtDate(d.createdAt), sort: d.createdAt.getTime() },
                  },
                  card: (
                    <div className="uv-panel flex h-full gap-3 p-4">
                      <span
                        className={cn(
                          "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
                          HUE_TILE[look.hue],
                        )}
                        title={look.label}
                      >
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-col gap-1">
                        <p className="truncate text-sm font-medium" title={d.fileName}>
                          {d.fileName}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={hueFor(d.type)}>{humanizeEnum(d.type)}</Badge>
                          <Badge tone={d.isPrivate ? "muted" : "sky"}>
                            {d.isPrivate ? "Private" : "Public"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {look.label} · {(d.sizeBytes / 1024).toFixed(1)} KB ·
                          uploaded <RelativeDate date={d.createdAt} now={now} />
                        </p>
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

export default function AdminClinicDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">Loading clinic…</p>
      }
    >
      <ClinicDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ClinicDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  return <Content id={id} searchParams={searchParams} />;
}
