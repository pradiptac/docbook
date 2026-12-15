import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getOwnedClinic,
  listClinicAssociations,
  requireRoles,
  toAssociationDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { ClinicAssociationsPanel } from "@/components/associations/clinic-associations-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/associations");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/clinic");
  }

  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/register/clinic");

  const associations = await listClinicAssociations(prisma, ctx.me.user.id);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          {clinic.name}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Doctor associations
        </h1>
        <p className="text-muted-foreground">
          Invite doctors to a branch or review join requests.
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to clinic dashboard
      </Link>
      <div className="uv-fade-up-delay uv-panel p-6">
        <ClinicAssociationsPanel
          branches={clinic.branches.map((b) => ({
            id: b.id,
            name: b.name,
            slug: b.slug,
          }))}
          initialRows={associations.map((r) =>
            toAssociationDto(r, { includeInviteTokenHint: true }),
          )}
        />
      </div>
    </>
  );
}

export default function ClinicAssociationsPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
