import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listCarePlansAdmin, listCarePlanSubscribers, listSpecialities, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { CarePlanManager } from "./care-plan-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/care-plans");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [data, subscribers, specialities] = await Promise.all([
    listCarePlansAdmin(prisma),
    listCarePlanSubscribers(prisma),
    listSpecialities(prisma),
  ]);
  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin · Plans and offers</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">Patient care plans</h1>
        <p className="max-w-2xl text-muted-foreground">
          Memberships patients buy for a monthly allowance of online consults. Covered consults cost the patient nothing;
          the doctor is paid the per-consult rate from the plan pool.
        </p>
      </div>
      <section className="uv-fade-up-delay mt-6">
        <CarePlanManager
          data={data}
          subscribers={subscribers}
          specialities={specialities.map((s) => ({ id: s.id, label: s.name }))}
        />
      </section>
    </>
  );
}

export default function AdminCarePlansPage() {
  return (
    <Suspense fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
