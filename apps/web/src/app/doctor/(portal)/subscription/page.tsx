import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getDoctorByUserId,
  getEntitlements,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { featureLabel } from "@/lib/feature-labels";
import { getTranslator } from "@/lib/i18n/server-t";
import { SubscriptionCheckoutButton } from "./checkout-button";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/subscription");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const doctor = await getDoctorByUserId(prisma, ctx.me.user.id);
  if (!doctor) redirect("/register/doctor");

  const { plan, subscription, entitlements } = await getEntitlements(prisma, {
    kind: "doctor",
    doctorProfileId: doctor.id,
  });

  const paidPlans = await prisma.subscriptionPlan.findMany({
    where: {
      audience: "DOCTOR",
      isActive: true,
      pricePaise: { gt: 0 },
    },
    orderBy: { sortOrder: "asc" },
  });

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.doctorSubscription")}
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
        href="/doctor"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("portal.backToDoctorDashboard")}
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
      {paidPlans.length > 0 ? (
        <section className="uv-fade-up-delay-2 uv-panel flex flex-col gap-4 p-6">
          <h2 className="font-heading text-lg font-medium">{t("portal.upgrade")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("portal.upgradeHint")}
          </p>
          {paidPlans.map((p) => (
            <div key={p.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{p.name}</p>
                <p className="text-sm text-muted-foreground">
                  ₹{((p.pricePaise ?? 0) / 100).toFixed(0)}
                  {p.billingInterval ? ` / ${p.billingInterval.toLowerCase()}` : ""}
                </p>
              </div>
              <SubscriptionCheckoutButton
                planCode={p.code}
                label={`Checkout ${p.name}`}
              />
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Sandbox checkouts auto-capture and activate the plan. Live Razorpay
            requires a real payment.
          </p>
        </section>
      ) : null}
      {plan ? (
        <section className="uv-panel flex flex-col gap-2 p-5 text-sm">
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

export default function DoctorSubscriptionPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
