import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listClinicVerificationQueue,
  listDoctorVerificationQueue,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import {
  VerificationsTable,
  type VerificationRow,
} from "./verifications-table";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/verifications");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const [doctors, clinics] = await Promise.all([
    listDoctorVerificationQueue(prisma),
    listClinicVerificationQueue(prisma),
  ]);

  const rows: VerificationRow[] = [
    ...doctors.map((doctor) => ({
      id: doctor.id,
      kind: "doctors" as const,
      name: doctor.displayName ?? doctor.slug,
      slug: doctor.slug,
      email: doctor.user?.email ?? null,
      status: doctor.verificationStatus,
      submittedAt: doctor.submittedAt,
      meta: `Specialities: ${
        doctor.specialities.map((s) => s.name).join(", ") || "—"
      }; Docs: ${doctor.documents.length}`,
    })),
    ...clinics.map((clinic) => ({
      id: clinic.id,
      kind: "clinics" as const,
      name: clinic.name,
      slug: clinic.slug,
      email: clinic.owner?.email ?? null,
      status: clinic.verificationStatus,
      submittedAt: clinic.submittedAt,
      meta: `Branches: ${clinic.branches.length}; Docs: ${clinic.documents.length}`,
    })),
  ];

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Verification queue
        </h1>
        <p className="text-muted-foreground">
          Approve, reject, or suspend doctor and clinic profiles.
        </p>
      </div>
      <section className="uv-fade-up-delay">
        <VerificationsTable rows={rows} />
      </section>
    </>
  );
}

export default function AdminVerificationsPage() {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">Loading queue…</p>
      }
    >
      <Content />
    </Suspense>
  );
}
