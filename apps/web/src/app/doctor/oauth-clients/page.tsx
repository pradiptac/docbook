import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { getTranslator } from "@/lib/i18n/server-t";
import { OauthClientsManager } from "@/app/clinic/oauth-clients/oauth-clients-manager";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/oauth-clients");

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
          {t("portal.doctorIntegrations")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("portal.oauthClients")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.oauthSupport")}
        </p>
      </div>
      <Link
        href="/doctor"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("portal.backToDoctorDashboard")}
      </Link>
      <div className="uv-fade-up-delay">
        <OauthClientsManager listPath="/api/v1/doctors/me/oauth-clients" />
      </div>
    </>
  );
}

export default function DoctorOauthClientsPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
