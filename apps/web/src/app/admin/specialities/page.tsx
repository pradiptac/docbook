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
  if (!ctx) redirect("/login?next=/admin/specialities");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/specialities");
  }

  const items = await listCatalog(prisma, "speciality");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Specializations
        </h1>
        <p className="text-muted-foreground">
          Catalogue used by doctor onboarding and discovery filters.
        </p>
      </div>
      <AdminNav current="/admin/specialities" />
      <CatalogManager
        kind="specialities"
        title="Specializations"
        placeholder="e.g. Neurology"
        initial={items}
      />
    </>
  );
}

export default function AdminSpecialitiesPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading specialities…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
