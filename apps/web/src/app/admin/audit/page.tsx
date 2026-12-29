import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAuditLogs, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { AuditTable, type AuditRow } from "./audit-table";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/audit");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const logs = await listAuditLogs(prisma, { take: 1000 });

  const initial: AuditRow[] = logs.map((log) => ({
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    actorName: log.actor?.name ?? null,
    actorEmail: log.actor?.email ?? null,
    createdAt: log.createdAt.toISOString(),
  }));

  return (
    <>
      <PageHeader
        className="uv-fade-up"
        eyebrow="Super Admin"
        title="Audit logs"
        description="Sensitive admin and domain actions recorded server-side. Showing the latest 1,000."
      />
      <section className="uv-fade-up-delay">
        <AuditTable initial={initial} />
      </section>
    </>
  );
}

export default function AdminAuditPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading audit…</p>}>
        <Content />
      </Suspense>
  );
}
