import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listCatalog, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { CatalogManager } from "@/components/admin/catalog-manager";
import { AdminNav } from "../admin-nav";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/qualifications");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/qualifications");
  }

  const items = await listCatalog(prisma, "qualification");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Qualifications
        </h1>
        <p className="text-muted-foreground">
          Medical degrees used in doctor registration (MBBS, MD, DNB, …).
        </p>
      </div>
      <AdminNav current="/admin/qualifications" />
      <CatalogManager
        kind="qualifications"
        title="Qualifications"
        placeholder="e.g. MD"
        initial={items}
      />
    </>
  );
}

export default function AdminQualificationsPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading qualifications…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
