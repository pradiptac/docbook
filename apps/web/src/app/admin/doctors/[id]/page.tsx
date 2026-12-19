import { Suspense } from "react";
import Link from "next/link";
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
import { fmtDate } from "@/lib/status";
import { formatFeePaise } from "@/lib/format-ist";
import { DoctorProfileForm } from "./doctor-profile-form";
import { DoctorSuspendButton } from "./doctor-actions";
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

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseTab(raw: string | string[] | undefined): Tab {
  const v = typeof raw === "string" ? raw : undefined;
  return TABS.includes(v as Tab) ? (v as Tab) : "profile";
}

function summarizeWeekly(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  return raw
    .map((slot) => {
      if (!slot || typeof slot !== "object") return null;
      const s = slot as { day?: number; start?: string; end?: string };
      if (
        typeof s.day !== "number" ||
        typeof s.start !== "string" ||
        typeof s.end !== "string"
      ) {
        return null;
      }
      const day = DAY_NAMES[s.day] ?? `Day ${s.day}`;
      return `${day} ${s.start}–${s.end}`;
    })
    .filter((x): x is string => Boolean(x));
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
  const weeklyLines = summarizeWeekly(doctor.weeklyAvailability);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-3">
        <p className="uv-label">Super Admin · Doctors</p>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-heading text-4xl font-semibold tracking-tight">
                {name}
              </h1>
              <StatusBadge status={doctor.verificationStatus} />
            </div>
            <p className="text-sm text-muted-foreground">
              /{doctor.slug} · {doctor.user.email}
              {doctor.user.phone ? ` · ${doctor.user.phone}` : ""}
            </p>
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
        <Link
          href="/admin/doctors"
          className="w-fit text-sm text-muted-foreground hover:underline"
        >
          ← Back to doctors
        </Link>
      </div>

      <nav className="uv-fade-up-delay mt-6 flex flex-wrap gap-1 border-b border-border pb-px">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/doctors/${doctor.id}?tab=${t}`}
            className={
              tab === t
                ? "border-b-2 border-[var(--db-brand-ink,#0A4F4C)] px-3 py-2 text-sm font-medium text-[var(--db-brand-ink,#0A4F4C)]"
                : "px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
            }
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </Link>
        ))}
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
          <div className="uv-panel overflow-x-auto p-5">
            {doctor.associations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No clinic associations.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Clinic</th>
                    <th className="py-2 pr-3 font-medium">Branch</th>
                    <th className="py-2 pr-3 font-medium">Type</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Department</th>
                  </tr>
                </thead>
                <tbody>
                  {doctor.associations.map((a) => (
                    <tr key={a.id} className="border-b border-border/60">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/admin/clinics/${a.clinic.id}`}
                          className="font-medium hover:underline"
                        >
                          {a.clinic.name}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3">
                        {a.branch.name}
                        {a.branch.city ? ` · ${a.branch.city}` : ""}
                      </td>
                      <td className="py-2.5 pr-3">{a.type}</td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="py-2.5">
                        {a.department?.name ?? a.roomLabel ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : null}

        {tab === "availability" ? (
          <div className="uv-panel flex flex-col gap-3 p-5">
            <h2 className="font-heading text-lg font-medium">
              Weekly availability
            </h2>
            {weeklyLines.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No weekly hours on the doctor profile.
              </p>
            ) : (
              <ul className="list-inside list-disc text-sm">
                {weeklyLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              Clinic-branch schedules may override this. Association schedules
              with active slots:{" "}
              {
                doctor.associations.filter((a) => a.schedules.length > 0)
                  .length
              }
              .
            </p>
            <pre className="overflow-x-auto rounded-[8px] bg-foreground/[.04] p-3 text-xs">
              {JSON.stringify(doctor.weeklyAvailability ?? [], null, 2)}
            </pre>
          </div>
        ) : null}

        {tab === "appointments" ? (
          <div className="uv-panel flex flex-col gap-3 p-5">
            <p className="text-sm text-muted-foreground">
              {doctor._count.appointments} appointment
              {doctor._count.appointments === 1 ? "" : "s"} on record.
            </p>
            <Link
              href={`/admin/appointments?doctorId=${doctor.id}`}
              className="uv-btn-primary h-10 w-fit px-4 text-sm"
            >
              Open appointments filtered by this doctor
            </Link>
          </div>
        ) : null}

        {tab === "documents" ? (
          <div className="uv-panel overflow-x-auto p-5">
            {doctor.documents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No documents.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Type</th>
                    <th className="py-2 pr-3 font-medium">File</th>
                    <th className="py-2 pr-3 font-medium">Size</th>
                    <th className="py-2 font-medium">Uploaded</th>
                  </tr>
                </thead>
                <tbody>
                  {doctor.documents.map((d) => (
                    <tr key={d.id} className="border-b border-border/60">
                      <td className="py-2.5 pr-3">{d.type}</td>
                      <td className="py-2.5 pr-3">{d.fileName}</td>
                      <td className="py-2.5 pr-3">
                        {(d.sizeBytes / 1024).toFixed(1)} KB
                      </td>
                      <td className="py-2.5">{fmtDate(d.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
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
