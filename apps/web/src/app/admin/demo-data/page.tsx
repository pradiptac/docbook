import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listDemoProfiles, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { DemoDataClient } from "./demo-data-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/demo-data");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const rows = await listDemoProfiles(prisma);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Demo data
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Doctors and clinics marked as demo or QA data are hidden from public
          search, listings and the sitemap; their pages stay reachable by link
          but aren&apos;t indexed. Mark profiles from the Doctors or Clinics
          tables (row menu or bulk select).
        </p>
      </div>
      <section className="uv-fade-up-delay">
        <DemoDataClient rows={rows} />
      </section>
    </>
  );
}

export default function AdminDemoDataPage() {
  return (
    <Suspense
      fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}
    >
      <Content />
    </Suspense>
  );
}
