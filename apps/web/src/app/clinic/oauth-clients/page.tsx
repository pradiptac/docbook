import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getOwnedClinic, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { OauthClientsManager } from "./oauth-clients-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/oauth-clients");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/clinic");
  }

  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  if (!clinic) redirect("/register/clinic");

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Clinic integrations
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          OAuth clients
        </h1>
        <p className="text-muted-foreground">
          Issue client credentials for HIS/EMR systems. Exchange for short-lived{" "}
          <code className="text-xs">dbk_at_…</code> access tokens.
        </p>
      </div>
      <Link
        href="/clinic"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to clinic dashboard
      </Link>
      <div className="uv-fade-up-delay">
        <OauthClientsManager listPath="/api/v1/clinics/me/oauth-clients" />
      </div>
    </>
  );
}

export default function ClinicOauthClientsPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
