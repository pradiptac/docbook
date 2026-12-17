import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { getTranslator } from "@/lib/i18n/server-t";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const doctor = await getDoctorByUserId(prisma, ctx.me.user.id);
  if (!doctor) redirect("/register/doctor");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.doctorDashboard")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {doctor.displayName ?? ctx.me.user.name}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.verificationStatus", {
            status: doctor.verificationStatus,
            step: doctor.onboardingStep,
          })}
        </p>
      </div>
      <div className="uv-fade-up-delay flex flex-wrap gap-3">
        <Link href="/register/doctor" className="uv-btn-ghost h-10">
          {t("portal.editOnboarding")}
        </Link>
        <Link href="/doctor/associations" className="uv-btn-ghost h-10">
          {t("portal.clinicAssociations")}
        </Link>
        <Link href="/doctor/subscription" className="uv-btn-ghost h-10">
          {t("portal.subscription")}
        </Link>
        <Link href="/doctor/api-keys" className="uv-btn-ghost h-10">
          {t("portal.apiKeys")}
        </Link>
        <Link href="/doctor/oauth-clients" className="uv-btn-ghost h-10">
          {t("portal.oauthClients")}
        </Link>
        <Link href="/doctor/webhooks" className="uv-btn-ghost h-10">
          {t("portal.webhooks")}
        </Link>
        <Link href="/doctor/appointments" className="uv-btn-primary h-10">
          {t("portal.dayQueue")}
        </Link>
        <Link href="/doctor/schedule-exceptions" className="uv-btn-ghost h-10">
          Schedule exceptions
        </Link>
        <Link href="/doctor/analytics" className="uv-btn-ghost h-10">
          {t("portal.analytics")}
        </Link>
        <Link href="/doctor/prescriptions" className="uv-btn-ghost h-10">
          {t("portal.prescriptions")}
        </Link>
        {doctor.verificationStatus === "APPROVED" ? (
          <>
            <Link href={`/doctor/${doctor.slug}`} className="uv-btn-primary h-10">
              {t("portal.publicProfile")}
            </Link>
            <Link
              href={`/doctor/${doctor.slug}#promote`}
              className="uv-btn-ghost h-10"
            >
              {t("portal.promoKit")}
            </Link>
          </>
        ) : null}
      </div>
      <section className="uv-fade-up-delay-2 uv-panel flex flex-col gap-3 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">{t("portal.specialities")}</h2>
        <p className="text-muted-foreground">
          {doctor.specialities.map((s) => s.speciality.name).join(", ") || "—"}
        </p>
        <h2 className="font-heading text-lg font-medium">{t("portal.locations")}</h2>
        <ul className="text-muted-foreground">
          {doctor.locations.map((l) => (
            <li key={l.id}>
              {l.name}, {l.city}, {l.state} {l.pinCode}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function DoctorDashboardPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
