import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  getEntitlements,
  getOwnedClinic,
  requireRoles,
  toPlanDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/subscription");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/clinic");
  }

  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/register/clinic");

  const { plan, subscription, entitlements } = await getEntitlements(prisma, {
    kind: "clinic",
    clinicId: clinic.id,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Clinic subscription
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {plan?.name ?? "No plan"}
        </h1>
        <p className="text-muted-foreground">
          {subscription
            ? `Status: ${subscription.status}`
            : "Free plan entitlements apply until approval assigns a subscription."}
          {plan?.isPlaceholder ? " · Placeholder limits (D-003 open)." : ""}
        </p>
      </div>
      <Link href="/clinic" className="text-sm underline">
        Back to clinic dashboard
      </Link>
      <section className="flex flex-col gap-2 text-sm">
        <h2 className="text-base font-medium">Entitlements</h2>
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
        <pre className="overflow-auto rounded-lg border border-border p-3 text-xs">
          {JSON.stringify(toPlanDto(plan), null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

export default function ClinicSubscriptionPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
