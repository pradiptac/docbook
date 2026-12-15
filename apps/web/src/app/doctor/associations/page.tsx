import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listDoctorAssociations,
  requireRoles,
  toAssociationDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { DoctorAssociationsPanel } from "@/components/associations/doctor-associations-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/associations");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const associations = await listDoctorAssociations(prisma, ctx.me.user.id);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Doctor
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Clinic associations
        </h1>
        <p className="text-muted-foreground">
          Accept clinic invites or request to join a branch.
        </p>
      </div>
      <Link
        href="/doctor"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to doctor dashboard
      </Link>
      <div className="uv-fade-up-delay uv-panel p-6">
        <DoctorAssociationsPanel
          initialRows={associations.map((r) => toAssociationDto(r))}
        />
      </div>
    </>
  );
}

export default function DoctorAssociationsPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
