import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { adminAlerts, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AlertsManager } from "./alerts-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/health-alerts");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const alerts = await adminAlerts(prisma);
  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin · Engagement</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Health alerts
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Seasonal and local alerts show on patients&apos; Home page, at most
          two at a time. Choose the months each one repeats in, or exact dates,
          and leave cities empty for everywhere. A patient&apos;s city is where
          their latest visit was. &ldquo;Take care now&rdquo; alerts are also
          sent once as a notice to patients who visited in those cities in the
          last year.
        </p>
      </div>
      <section className="uv-fade-up-delay mt-6">
        <AlertsManager initial={alerts} />
      </section>
    </>
  );
}

export default function AdminHealthAlertsPage() {
  return (
    <Suspense
      fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
    >
      <Content />
    </Suspense>
  );
}
