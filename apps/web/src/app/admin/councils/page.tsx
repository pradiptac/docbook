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
  if (!ctx) redirect("/login?next=/admin/councils");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/councils");
  }

  const items = await listCatalog(prisma, "registration_council");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Registration councils
        </h1>
        <p className="text-muted-foreground">
          Councils shown on doctor registration (NMC, DCI, state councils, …).
        </p>
      </div>
      <AdminNav current="/admin/councils" />
      <CatalogManager
        kind="councils"
        title="Councils"
        placeholder="e.g. National Medical Commission (NMC)"
        initial={items}
      />
    </>
  );
}

export default function AdminCouncilsPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading councils…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
