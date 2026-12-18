import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getMemberClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { getTranslator } from "@/lib/i18n/server-t";
import { StatusBadge } from "@/components/ui/status-badge";
import { humanizeEnum } from "@/lib/status";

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
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <StatusBadge status={clinic.verificationStatus} />
          {clinic.verificationStatus !== "APPROVED" ? (
            <span>Onboarding step: {humanizeEnum(clinic.onboardingStep)}</span>
          ) : null}
        </div>
      </div>
      <div className="uv-fade-up-delay flex flex-wrap gap-3">
        <Link href="/clinic/appointments" className="uv-btn-primary h-10">
          {t("portal.opdQueue")}
        </Link>
        {isOwner && clinic.verificationStatus !== "APPROVED" ? (
          <Link href="/register/clinic" className="uv-btn-ghost h-10">
            {t("portal.editOnboarding")}
          </Link>
        ) : null}
        {clinic.verificationStatus === "APPROVED" ? (
          <>
            <Link href={`/clinic/${clinic.slug}`} className="uv-btn-ghost h-10">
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
    <AppShell area="clinic">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </AppShell>
  );
}
