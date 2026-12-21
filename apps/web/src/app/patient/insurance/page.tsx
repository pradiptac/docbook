import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listFamilyMembers,
  listInsuranceProviders,
  listMyInsurance,
  toFamilyMemberDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { InsuranceManager } from "./insurance-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/insurance");
  const userId = ctx.me.user.id;

  const [policies, insurers, family] = await Promise.all([
    listMyInsurance(prisma, userId),
    listInsuranceProviders(prisma, { activeOnly: true, seed: true }),
    listFamilyMembers(prisma, userId)
      .then((rows) => rows.map(toFamilyMemberDto))
      .catch(() => []),
  ]);

  return (
    <div className="flex flex-col gap-5 sm:gap-8">
      <div className="uv-fade-up flex flex-col gap-1 sm:gap-2">
        <h1 className="hidden font-heading text-4xl font-semibold tracking-tight md:block">Insurance</h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Save your health policies so you can see which doctors accept them. We keep the policy number encrypted and
          show only its last 4 digits.
        </p>
      </div>
      <InsuranceManager
        initial={policies}
        insurers={insurers.map((i) => ({ id: i.id, name: i.name, kind: i.kind }))}
        family={family
          .filter((m) => m.relationship !== "SELF")
          .map((m) => ({ id: m.id, name: m.fullName, relationship: m.relationship }))}
        selfName={ctx.me.user.name ?? ""}
      />
    </div>
  );
}

export default function InsurancePage() {
  return (
    <PageShell width="lg" chrome="app" title="Insurance" backHref="/patient/account">
      <Suspense fallback={<div className="db-shimmer min-h-[40vh] rounded-3xl" aria-hidden />}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
