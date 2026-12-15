import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listFamilyMembers,
  requireRoles,
  toFamilyMemberDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { FamilyForm } from "./family-form";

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
    redirect("/login");
  }

  const members = (await listFamilyMembers(prisma, ctx.me.user.id)).map(
    toFamilyMemberDto,
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Patient profile
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Family members
        </h1>
        <p className="text-muted-foreground">
          Book for yourself or a family member. No medical history collected in
          MVP.
        </p>
      </div>

      <ul className="uv-fade-up-delay flex flex-col gap-3">
        {members.map((m) => (
          <li key={m.id} className="uv-panel p-4 text-sm">
            <strong>{m.fullName}</strong> · {m.relationship.toLowerCase()}
            {m.dateOfBirth ? ` · born ${m.dateOfBirth}` : ""}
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
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
