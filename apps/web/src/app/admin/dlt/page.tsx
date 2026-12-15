import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listDltSmsTemplates, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { DltManager } from "./dlt-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/dlt");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/dlt");
  }

  const rows = await listDltSmsTemplates(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          DLT SMS templates
        </h1>
        <p className="text-muted-foreground">
          India TRAI DLT registration workflow for SMS content (console mock
          until operator credentials are wired).
        </p>
      </div>
      <AdminNav current="/admin/dlt" />
      <DltManager
        initial={rows.map((r) => ({
          id: r.id,
          key: r.key,
          bodyText: r.bodyText,
          dltHeader: r.dltHeader,
          dltTemplateId: r.dltTemplateId,
          dltStatus: r.dltStatus,
          dltRejectionReason: r.dltRejectionReason,
        }))}
      />
    </>
  );
}

export default function AdminDltPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
