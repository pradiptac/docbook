import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listReachCampaignsAdmin, listReachPackagesAdmin, listSpecialities, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { ReachAdminClient } from "./reach-admin-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/reach");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [packages, campaigns, specialities, cities] = await Promise.all([
    listReachPackagesAdmin(prisma),
    listReachCampaignsAdmin(prisma),
    listSpecialities(prisma),
    prisma.doctorPracticeLocation.findMany({ distinct: ["city"], select: { city: true }, orderBy: { city: "asc" }, take: 300 }),
  ]);
  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin · Plans and offers</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">Sponsored listings</h1>
        <p className="max-w-2xl text-muted-foreground">
          View packages doctors buy (pay first). A sponsored doctor is shown at the top of matching search and listing pages,
          always labelled &quot;Sponsored&quot;, until the views are delivered. One view per person per day; bots are not counted.
        </p>
      </div>
      <ReachAdminClient
        packages={packages}
        campaigns={campaigns}
        specialities={specialities.map((s) => ({ id: s.id, name: s.name }))}
        cities={cities.map((c) => c.city).filter(Boolean)}
      />
    </>
  );
}

export default function AdminReachPage() {
  return (
    <Suspense fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
