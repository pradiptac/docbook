import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { loadConsultWorkspace, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { ConsultWorkspace } from "./consult-workspace";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/doctor/consult/${id}`);
  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const ws = await loadConsultWorkspace(prisma, ctx.me.user.id, id).catch(() => null);
  if (!ws) notFound();
  return <ConsultWorkspace initial={ws} />;
}

export default function ConsultPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-muted-foreground">Loading workspace…</p>}>
      <Content params={params} />
    </Suspense>
  );
}
