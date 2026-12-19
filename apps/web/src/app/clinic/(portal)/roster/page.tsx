import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getMemberClinic, requireRoles, rosterWeek } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { PageHeader } from "@/components/ui/page-header";
import { RosterClient } from "./roster-client";

async function Content({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/roster");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const clinic = await getMemberClinic(prisma, ctx.me.user.id);
  const gate = clinicPortalGate({ roles: ctx.roles, hasClinic: clinic != null, branchCount: clinic?.branches.length ?? 0 });
  if (gate.action === "redirect") redirect(gate.href);
  const data = await rosterWeek(prisma, ctx.me.user.id, sp.week);
  return <RosterClient data={data} />;
}

export default function RosterPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  return (
    <>
      <PageHeader title="Roster" description="Who works when, at which branch and counter." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
