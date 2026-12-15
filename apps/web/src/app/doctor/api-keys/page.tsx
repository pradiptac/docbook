import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getDoctorByUserId, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { ApiKeysManager } from "@/app/clinic/api-keys/api-keys-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/api-keys");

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
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Doctor integrations
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          API keys
        </h1>
        <p className="text-muted-foreground">
          Issue Bearer keys for practice software. Secrets are shown once at
          creation.
        </p>
      </div>
      <Link
        href="/doctor"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to doctor dashboard
      </Link>
      <div className="uv-fade-up-delay">
        <ApiKeysManager listPath="/api/v1/doctors/me/api-keys" />
      </div>
    </>
  );
}

export default function DoctorApiKeysPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
