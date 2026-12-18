import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getOwnedClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { getTranslator } from "@/lib/i18n/server-t";
import { ApiKeysManager } from "./api-keys-manager";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/api-keys");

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
          {t("portal.apiKeys")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.apiKeysSupport")}
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("portal.backToClinicDashboard")}
      </Link>
      <div className="uv-fade-up-delay">
        <ApiKeysManager listPath="/api/v1/clinics/me/api-keys" />
      </div>
    </>
  );
}

export default function ClinicApiKeysPage() {
  return (
    <AppShell area="clinic">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </AppShell>
  );
}
