import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getEntitlements,
  getOwnedClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import {
  redirectIfClinicPortalBlocked,
  redirectOnMissingClinicBranch,
} from "@/lib/clinic-portal-redirect";
import { featureLabel } from "@/lib/feature-labels";
import { getTranslator } from "@/lib/i18n/server-t";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/subscription");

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
  const gate = clinicPortalGate({
    roles: ctx.roles,
    hasClinic: clinic != null,
    branchCount: clinic?.branches.length ?? 0,
  });
  redirectIfClinicPortalBlocked(gate);
  if (!clinic) redirect("/forbidden");

  let billing: Awaited<ReturnType<typeof getEntitlements>>;
  try {
    billing = await getEntitlements(prisma, {
      kind: "clinic",
      clinicId: clinic.id,
    });
  } catch (error) {
    redirectOnMissingClinicBranch(ctx.roles, error);
  }
  const { plan, subscription, entitlements } = billing;

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.clinicSubscription")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {plan?.name ?? t("portal.noPlan")}
        </h1>
        <p className="text-muted-foreground">
          {subscription
            ? t("portal.statusLabel", { status: subscription.status })
            : t("portal.subscriptionFreeHint")}
          {plan?.isPlaceholder ? ", Placeholder limits (D-003 open)." : ""}
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("portal.backToClinicDashboard")}
      </Link>
      <section className="uv-fade-up-delay uv-panel flex flex-col gap-2 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">{t("portal.entitlements")}</h2>
        <ul className="text-muted-foreground">
          {entitlements.map((e) => (
            <li key={e.featureKey}>
              {featureLabel(e.featureKey)}:{" "}
              {!e.enabled
                ? "off"
                : e.limit == null
                  ? "unlimited"
                  : e.usage != null
                    ? `${e.usage} / ${e.limit}`
                    : `limit ${e.limit}`}
            </li>
          ))}
        </ul>
      </section>
      {plan ? (
        <section className="uv-fade-up-delay-2 uv-panel flex flex-col gap-2 p-5 text-sm">
          <h2 className="font-heading text-lg font-medium">Plan details</h2>
          <dl className="grid gap-2 text-muted-foreground sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide">Code</dt>
              <dd className="font-medium text-foreground">{plan.code}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide">Audience</dt>
              <dd className="font-medium text-foreground">{plan.audience}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide">Price</dt>
              <dd className="font-medium text-foreground">
                {plan.pricePaise == null
                  ? "Free"
                  : `₹${(plan.pricePaise / 100).toFixed(0)}${
                      plan.billingInterval
                        ? ` / ${plan.billingInterval.toLowerCase()}`
                        : ""
                    }`}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide">Status</dt>
              <dd className="font-medium text-foreground">
                {plan.isActive ? "Active" : "Inactive"}
                {plan.isPlaceholder ? " · Placeholder" : ""}
              </dd>
            </div>
          </dl>
          {plan.description ? (
            <p className="text-muted-foreground">{plan.description}</p>
          ) : null}
        </section>
      ) : null}
    </>
  );
}

export default function ClinicSubscriptionPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
