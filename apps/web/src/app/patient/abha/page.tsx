import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getPatientAbha, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AbhaForm } from "./abha-form";
import { AbdmExtensions } from "./abdm-extensions";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/abha");

  try {
    requireRoles(ctx.roles, ["PATIENT", "SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/patient/abha");
  }

  const initial = await getPatientAbha(prisma, ctx.me.user.id);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          ABDM
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Link ABHA
        </h1>
        <p className="text-muted-foreground">
          Store ABHA identifiers, link completed visits as care-context stubs,
          and manage local consent artefacts. Full FHIR/HIP exchange is not
          enabled yet.
        </p>
      </div>

      <AbhaForm initial={initial} />
      <AbdmExtensions abhaVerified={initial.abhaVerified} />

      <Link href="/patient" className="uv-btn-ghost h-10 w-fit">
        Back to patient home
      </Link>
    </div>
  );
}

export default function PatientAbhaPage() {
  return (
    <PageShell width="md">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
