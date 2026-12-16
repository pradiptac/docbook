import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { getTranslator } from "@/lib/i18n/server-t";
import { WebhooksManager } from "@/app/clinic/webhooks/webhooks-manager";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/webhooks");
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
          {t("portal.webhooks")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.webhooksSupport")}
        </p>
      </div>
      <Link
        href="/doctor"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("portal.backToDoctorDashboard")}
      </Link>
      <div className="uv-fade-up-delay">
        <WebhooksManager basePath="/api/v1/doctors/me/webhooks" />
      </div>
    </>
  );
}

export default function DoctorWebhooksPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
