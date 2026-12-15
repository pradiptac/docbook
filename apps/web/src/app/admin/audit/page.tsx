import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAuditLogs, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/audit");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/audit");
  }

  const logs = await listAuditLogs(prisma, { take: 100 });

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Audit logs
        </h1>
        <p className="text-muted-foreground">
          Sensitive admin and domain actions recorded server-side.
        </p>
      </div>
      <AdminNav current="/admin/audit" />
      <section className="uv-fade-up-delay flex flex-col gap-2">
        {logs.map((log) => (
          <article key={log.id} className="uv-panel p-4 text-sm">
            <p className="font-medium">{log.action}</p>
            <p className="text-muted-foreground">
              {log.entityType}
              {log.entityId ? ` · ${log.entityId}` : ""}
              {" · "}
              {log.actor
                ? `${log.actor.name} <${log.actor.email}>`
                : "system"}
              {" · "}
              {new Date(log.createdAt).toLocaleString("en-IN")}
            </p>
          </article>
        ))}
      </section>
    </>
  );
}

export default function AdminAuditPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-muted-foreground">Loading audit…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
