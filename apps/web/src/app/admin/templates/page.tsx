import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listNotificationTemplates,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { TemplateEditor } from "./template-editor";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/templates");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/templates");
  }

  const rows = await listNotificationTemplates(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Notification templates
        </h1>
        <p className="text-muted-foreground">
          Override code defaults for booking emails. Empty DB falls back to
          built-in copy.
        </p>
      </div>
      <AdminNav current="/admin/templates" />
      <TemplateEditor initial={rows} />
    </>
  );
}

export default function AdminTemplatesPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
