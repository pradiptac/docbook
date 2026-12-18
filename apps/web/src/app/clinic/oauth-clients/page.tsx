import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getOwnedClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { getTranslator } from "@/lib/i18n/server-t";
import { OauthClientsManager } from "./oauth-clients-manager";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/oauth-clients");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(
      isClinicStaffOnly(ctx.roles)
        ? "/forbidden?reason=clinic-staff"
        : "/forbidden",
    );
  }

  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/register/clinic");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.clinicIntegrations")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("portal.oauthClients")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.oauthSupport")}
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("portal.backToClinicDashboard")}
      </Link>
      <div className="uv-fade-up-delay">
        <OauthClientsManager listPath="/api/v1/clinics/me/oauth-clients" />
      </div>
    </>
  );
}

export default function ClinicOauthClientsPage() {
  return (
    <AppShell area="clinic">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </AppShell>
  );
}
