import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  familyHealthScore,
  listFamilyMembers,
  requireRoles,
  toFamilyMemberDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { FamilyForm } from "./family-form";
import { FamilyScoreBoard } from "@/components/engagement/family-score";
import { formatDateKey } from "@/lib/format-ist";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/family");

  try {
    requireRoles(ctx.roles, [
      "PATIENT",
      "DOCTOR",
      "CLINIC_OWNER",
      "CLINIC_STAFF",
      "SUPER_ADMIN",
    ]);
  } catch {
    redirect("/forbidden");
  }

  const [members, scores] = await Promise.all([
    listFamilyMembers(prisma, ctx.me.user.id).then((rows) => rows.map(toFamilyMemberDto)),
    familyHealthScore(prisma, ctx.me.user.id).catch(() => []),
  ]);

  return (
    <div className="flex flex-col gap-5 sm:gap-8">
      <div className="uv-fade-up flex flex-col gap-1 sm:gap-2">
        <h1 className="hidden font-heading text-4xl font-semibold tracking-tight md:block">
          Family members
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Book for yourself or a family member. We don&apos;t store medical
          history here.
        </p>
      </div>

      <FamilyScoreBoard people={scores} />

      <ul className="uv-fade-up-delay flex flex-col gap-3">
        {members.map((m) => (
          <li key={m.id} className="uv-panel p-4 text-sm">
            <strong>{m.fullName}</strong>, {m.relationship.toLowerCase()}
            {m.dateOfBirth ? `, born ${formatDateKey(m.dateOfBirth)}` : ""}
          </li>
        ))}
      </ul>

      <FamilyForm />

      <Link href="/patient" className="uv-btn-ghost h-10 w-fit">
        Back
      </Link>
    </div>
  );
}

export default function FamilyPage() {
  return (
    <PageShell width="lg" chrome="app" title="Family" backHref="/patient/account">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
