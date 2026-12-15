import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listSpecialities, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { SpecialityManager } from "./speciality-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/specialities");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/specialities");
  }

  const specialities = await listSpecialities(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Specialities
        </h1>
        <p className="text-muted-foreground">
          Catalogue used by doctor onboarding and discovery filters.
        </p>
      </div>
      <AdminNav current="/admin/specialities" />
      <SpecialityManager
        initial={specialities.map((s) => ({
          id: s.id,
          name: s.name,
          slug: s.slug,
        }))}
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
