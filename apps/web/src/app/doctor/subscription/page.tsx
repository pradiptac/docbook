import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getDoctorByUserId,
  getEntitlements,
  requireRoles,
  toPlanDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";

async function Content() {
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

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Doctor subscription
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {plan?.name ?? "No plan"}
        </h1>
        <p className="text-muted-foreground">
          {subscription
            ? `Status: ${subscription.status}`
            : "Free plan entitlements apply until approval assigns a subscription."}
          {plan?.isPlaceholder ? " · Placeholder limits (D-003 open)." : ""}
        </p>
      </div>
      <Link
        href="/doctor"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to doctor dashboard
      </Link>
      <section className="uv-fade-up-delay uv-panel flex flex-col gap-2 p-6 text-sm">
        <h2 className="font-heading text-lg font-medium">Entitlements</h2>
        <ul className="text-muted-foreground">
          {entitlements.map((e) => (
            <li key={e.featureKey}>
              {e.featureKey}:{" "}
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
        <pre className="uv-fade-up-delay-2 overflow-auto rounded-xl border border-border bg-white/50 p-3 text-xs">
          {JSON.stringify(toPlanDto(plan), null, 2)}
        </pre>
      ) : null}
    </>
  );
}

export default function DoctorSubscriptionPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
