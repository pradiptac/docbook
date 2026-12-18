import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listCatalog, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { CatalogManager } from "@/components/admin/catalog-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/languages");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const items = await listCatalog(prisma, "spoken_language");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Languages
        </h1>
        <p className="text-muted-foreground">
          Spoken languages offered on doctor registration profiles.
        </p>
      </div>
      <CatalogManager
        kind="languages"
        title="Languages"
        placeholder="e.g. Hindi"
        initial={items}
      />
    </>
  );
}

export default function AdminLanguagesPage() {
  return (
    <AppShell area="admin">
      <Suspense
        fallback={<p className="text-muted-foreground">Loading languages…</p>}
      >
        <Content />
      </Suspense>
    </AppShell>
  );
}
