import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  getAdminClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDate } from "@/lib/status";
import { ClinicOverviewForm } from "./clinic-overview-form";

const TABS = [
  "overview",
  "doctors",
  "staff",
  "appointments",
  "documents",
] as const;
type Tab = (typeof TABS)[number];

function parseTab(raw: string | string[] | undefined): Tab {
  const v = typeof raw === "string" ? raw : undefined;
  return TABS.includes(v as Tab) ? (v as Tab) : "overview";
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

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-3">
        <p className="uv-label">Super Admin · Clinics</p>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-heading text-4xl font-semibold tracking-tight">
                {clinic.name}
              </h1>
              <StatusBadge status={clinic.verificationStatus} />
            </div>
            <p className="text-sm text-muted-foreground">
              {clinic.facilityType.replaceAll("_", " ")} · /{clinic.slug}
              {primary
                ? ` · ${primary.city}, ${primary.state}`
                : ""}
            </p>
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
        <Link
          href="/admin/clinics"
          className="w-fit text-sm text-muted-foreground hover:underline"
        >
          ← Back to clinics
        </Link>
      </div>

      <div className="uv-fade-up-delay mt-6 grid gap-3 sm:grid-cols-3">
        <div className="uv-panel p-4">
          <p className="uv-label">Registered doctors</p>
          <p className="font-heading text-3xl font-semibold">
            {clinic.registeredDoctors}
          </p>
        </div>
        <div className="uv-panel p-4">
          <p className="uv-label">Branches</p>
          <p className="font-heading text-3xl font-semibold">
            {clinic.branches.length}
          </p>
        </div>
        <div className="uv-panel p-4">
          <p className="uv-label">Staff</p>
          <p className="font-heading text-3xl font-semibold">
            {clinic.memberships.length}
          </p>
        </div>
      </div>

      <nav className="uv-fade-up-delay mt-6 flex flex-wrap gap-1 border-b border-border pb-px">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/clinics/${clinic.id}?tab=${t}`}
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
        {tab === "overview" ? (
          <div className="flex flex-col gap-6">
            <dl className="uv-panel grid gap-3 p-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="uv-label">Contact</dt>
                <dd>
                  {clinic.contactEmail ?? "—"}
                  {clinic.contactPhone ? ` · ${clinic.contactPhone}` : ""}
                </dd>
              </div>
              <div>
                <dt className="uv-label">Appointments (30d)</dt>
                <dd>{clinic.appointmentsLast30Days}</dd>
              </div>
              <div>
                <dt className="uv-label">GSTIN</dt>
                <dd>{clinic.gstin ?? "—"}</dd>
              </div>
              <div>
                <dt className="uv-label">Created</dt>
                <dd>{fmtDate(clinic.createdAt)}</dd>
              </div>
              {primary ? (
                <div className="sm:col-span-2">
                  <dt className="uv-label">Primary branch</dt>
                  <dd>
                    {primary.name} — {primary.addressLine1}, {primary.city},{" "}
                    {primary.state} {primary.pinCode}
                  </dd>
                </div>
              ) : null}
            </dl>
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
          <div className="uv-panel overflow-x-auto p-5">
            {clinic.associations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No doctor associations.
              </p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Doctor</th>
                    <th className="py-2 pr-3 font-medium">Branch</th>
                    <th className="py-2 pr-3 font-medium">Type</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 font-medium">Specialities</th>
                  </tr>
                </thead>
                <tbody>
                  {clinic.associations.map((a) => (
                    <tr key={a.id} className="border-b border-border/60">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/admin/doctors/${a.doctor.id}`}
                          className="font-medium hover:underline"
                        >
                          {a.doctor.displayName ?? a.doctor.slug}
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
                        {a.doctor.specialities.length
                          ? a.doctor.specialities
                              .map((s) => s.speciality.name)
                              .join(", ")
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : null}

        {tab === "staff" ? (
          <div className="flex flex-col gap-4">
            <div className="uv-panel overflow-x-auto p-5">
              <h2 className="mb-3 font-heading text-lg font-medium">
                Memberships
              </h2>
              {clinic.memberships.length === 0 ? (
                <p className="text-sm text-muted-foreground">No members.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">User</th>
                      <th className="py-2 pr-3 font-medium">Email</th>
                      <th className="py-2 font-medium">Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clinic.memberships.map((m) => (
                      <tr key={m.id} className="border-b border-border/60">
                        <td className="py-2.5 pr-3">{m.user.name}</td>
                        <td className="py-2.5 pr-3">{m.user.email}</td>
                        <td className="py-2.5">{m.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="uv-panel overflow-x-auto p-5">
              <h2 className="mb-3 font-heading text-lg font-medium">
                Pending invitations
              </h2>
              {clinic.invitations.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No pending invitations.
                </p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Email</th>
                      <th className="py-2 pr-3 font-medium">Role</th>
                      <th className="py-2 font-medium">Expires</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clinic.invitations.map((inv) => (
                      <tr key={inv.id} className="border-b border-border/60">
                        <td className="py-2.5 pr-3">{inv.email}</td>
                        <td className="py-2.5 pr-3">{inv.role}</td>
                        <td className="py-2.5">{fmtDate(inv.expiresAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : null}

        {tab === "appointments" ? (
          <div className="uv-panel flex flex-col gap-3 p-5">
            <p className="text-sm text-muted-foreground">
              {clinic.appointmentsLast30Days} appointment
              {clinic.appointmentsLast30Days === 1 ? "" : "s"} in the last 30
              days.
            </p>
            <Link
              href={`/admin/appointments?clinicId=${clinic.id}`}
              className="uv-btn-primary h-10 w-fit px-4 text-sm"
            >
              Open appointments filtered by this clinic
            </Link>
          </div>
        ) : null}

        {tab === "documents" ? (
          <div className="uv-panel overflow-x-auto p-5">
            {clinic.documents.length === 0 ? (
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
                  {clinic.documents.map((d) => (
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
