import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getMemberClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { getTranslator } from "@/lib/i18n/server-t";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic");

  const isOwner = ctx.roles.includes("CLINIC_OWNER") || ctx.roles.includes("SUPER_ADMIN");
  const isStaff = ctx.roles.includes("CLINIC_STAFF");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect(isStaff ? "/forbidden" : "/register/clinic");
  }

  const clinic = await getMemberClinic(prisma, ctx.me.user.id);
  if (!clinic) {
    redirect(isOwner ? "/register/clinic" : "/forbidden");
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.clinicDashboard")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {clinic.name}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.verificationStatus", {
            status: clinic.verificationStatus,
            step: clinic.onboardingStep,
          })}
        </p>
      </div>
      <div className="uv-fade-up-delay flex flex-wrap gap-3">
        {isOwner ? (
          <Link href="/register/clinic" className="uv-btn-ghost h-10">
            {t("portal.editOnboarding")}
          </Link>
        ) : null}
        <Link href="/clinic/appointments" className="uv-btn-primary h-10">
          {t("portal.opdQueue")}
        </Link>
        <Link href="/clinic/analytics" className="uv-btn-ghost h-10">
          {t("portal.analytics")}
        </Link>
        {isOwner ? (
          <>
            <Link href="/clinic/associations" className="uv-btn-ghost h-10">
              {t("portal.doctorAssociations")}
            </Link>
            <Link href="/clinic/inventory" className="uv-btn-ghost h-10">
              Inventory
            </Link>
            <Link href="/clinic/lab-orders" className="uv-btn-ghost h-10">
              Lab orders
            </Link>
            <Link href="/clinic/opd-counters" className="uv-btn-ghost h-10">
              OPD counters
            </Link>
            <Link href="/clinic/subscription" className="uv-btn-ghost h-10">
              {t("portal.subscription")}
            </Link>
            <Link href="/clinic/api-keys" className="uv-btn-ghost h-10">
              {t("portal.apiKeys")}
            </Link>
            <Link href="/clinic/oauth-clients" className="uv-btn-ghost h-10">
              {t("portal.oauthClients")}
            </Link>
            <Link href="/clinic/staff" className="uv-btn-ghost h-10">
              {t("portal.staff")}
            </Link>
            <Link href="/clinic/webhooks" className="uv-btn-ghost h-10">
              {t("portal.webhooks")}
            </Link>
          </>
        ) : null}
        {clinic.verificationStatus === "APPROVED" ? (
          <>
            <Link href={`/clinic/${clinic.slug}`} className="uv-btn-primary h-10">
              {t("portal.publicProfile")}
            </Link>
            {isOwner ? (
              <Link
                href={`/clinic/${clinic.slug}#promote`}
                className="uv-btn-ghost h-10"
              >
                {t("portal.promoKit")}
              </Link>
            ) : null}
          </>
        ) : null}
      </div>
      <section className="uv-fade-up-delay-2 uv-panel flex flex-col gap-3 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">{t("portal.branches")}</h2>
        <ul className="text-muted-foreground">
          {clinic.branches.map((b) => (
            <li key={b.id}>
              {b.isPrimary ? "★ " : ""}
              {b.name}, {b.city}, {b.state} {b.pinCode}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function ClinicDashboardPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
