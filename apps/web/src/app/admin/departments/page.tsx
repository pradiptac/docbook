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
  if (!ctx) redirect("/login?next=/admin/departments");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/departments");
  }

  const items = await listCatalog(prisma, "department");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Departments
        </h1>
        <p className="text-muted-foreground">
          Shared department catalogue for doctor profiles and clinic offerings.
        </p>
      </div>
      <AdminNav current="/admin/departments" />
      <CatalogManager
        kind="departments"
        title="Departments"
        placeholder="e.g. Cardiology"
        initial={items}
      />
    </>
  );
}

export default function AdminDepartmentsPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading departments…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
