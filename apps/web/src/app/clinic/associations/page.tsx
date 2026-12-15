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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          {clinic.name}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Doctor associations
        </h1>
        <p className="text-muted-foreground">
          Invite doctors to a branch or review join requests.
        </p>
      </div>
      <Link href="/clinic" className="text-sm underline">
        Back to clinic dashboard
      </Link>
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
  );
}

export default function ClinicAssociationsPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
