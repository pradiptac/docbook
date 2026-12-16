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
  if (!ctx) redirect("/login?next=/admin/states");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/states");
  }

  const items = await listCatalog(prisma, "indian_state");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          States & UTs
        </h1>
        <p className="text-muted-foreground">
          Indian states and union territories for practice and clinic addresses.
        </p>
      </div>
      <AdminNav current="/admin/states" />
      <CatalogManager
        kind="states"
        title="States"
        placeholder="e.g. Maharashtra"
        initial={items}
      />
    </>
  );
}

export default function AdminStatesPage() {
  return (
    <PageShell>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading states…</p>}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
