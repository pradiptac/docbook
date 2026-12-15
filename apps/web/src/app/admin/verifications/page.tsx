import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listClinicVerificationQueue,
  listDoctorVerificationQueue,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { VerificationDecisionButtons } from "./decision-buttons";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/verifications");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/verifications");
  }

  const [doctors, clinics] = await Promise.all([
    listDoctorVerificationQueue(prisma),
    listClinicVerificationQueue(prisma),
  ]);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Verification queue
        </h1>
        <p className="text-muted-foreground">
          Approve, reject, or suspend doctor and clinic profiles.
        </p>
      </div>
      <AdminNav current="/admin/verifications" />

      <section className="uv-fade-up-delay flex flex-col gap-4">
        <h2 className="font-heading text-2xl font-semibold">Doctors</h2>
        {doctors.length === 0 ? (
          <p className="text-sm text-muted-foreground">No doctors in queue.</p>
        ) : (
          doctors.map((doctor) => (
            <article key={doctor.id} className="uv-panel flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-heading text-xl font-medium">
                    {doctor.displayName}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {doctor.user?.email} · {doctor.verificationStatus}
                    {doctor.submittedAt
                      ? ` · submitted ${new Date(doctor.submittedAt).toLocaleString("en-IN")}`
                      : ""}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">/{doctor.slug}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                Specialities:{" "}
                {doctor.specialities.map((s) => s.name).join(", ") || "—"}
                {" · "}
                Docs: {doctor.documents.length}
              </p>
              <VerificationDecisionButtons
                kind="doctors"
                id={doctor.id}
                status={doctor.verificationStatus}
              />
            </article>
          ))
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-2xl font-semibold">Clinics</h2>
        {clinics.length === 0 ? (
          <p className="text-sm text-muted-foreground">No clinics in queue.</p>
        ) : (
          clinics.map((clinic) => (
            <article key={clinic.id} className="uv-panel flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-heading text-xl font-medium">
                    {clinic.name}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {clinic.owner?.email} · {clinic.verificationStatus}
                    {clinic.submittedAt
                      ? ` · submitted ${new Date(clinic.submittedAt).toLocaleString("en-IN")}`
                      : ""}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">/{clinic.slug}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                Branches: {clinic.branches.length} · Docs:{" "}
                {clinic.documents.length}
              </p>
              <VerificationDecisionButtons
                kind="clinics"
                id={clinic.id}
                status={clinic.verificationStatus}
              />
            </article>
          ))
        )}
      </section>
    </>
  );
}

export default function AdminVerificationsPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading queue…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
