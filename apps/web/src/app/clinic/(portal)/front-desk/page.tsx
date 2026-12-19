import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { frontDeskBoard, getMemberClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { PageHeader } from "@/components/ui/page-header";
import { FrontDeskClient } from "./front-desk-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/front-desk");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const clinic = await getMemberClinic(prisma, ctx.me.user.id);
  const gate = clinicPortalGate({ roles: ctx.roles, hasClinic: clinic != null, branchCount: clinic?.branches.length ?? 0 });
  if (gate.action === "redirect") redirect(gate.href);
  if (!clinic) redirect("/forbidden");
  const board = await frontDeskBoard(prisma, ctx.me.user.id);
  return <FrontDeskClient initial={board} />;
}

export default function FrontDeskPage() {
  return (
    <>
      <PageHeader
        title="Front desk"
        description="Every doctor's line at a glance. Call the next token and the lobby screen updates."
      />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
