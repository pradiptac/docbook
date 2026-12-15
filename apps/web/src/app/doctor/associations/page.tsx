import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listDoctorAssociations,
  requireRoles,
  toAssociationDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { DoctorAssociationsPanel } from "@/components/associations/doctor-associations-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/associations");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const associations = await listDoctorAssociations(prisma, ctx.me.user.id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Doctor
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Clinic associations
        </h1>
        <p className="text-muted-foreground">
          Accept clinic invites or request to join a branch.
        </p>
      </div>
      <Link href="/doctor" className="text-sm underline">
        Back to doctor dashboard
      </Link>
      <DoctorAssociationsPanel
        initialRows={associations.map((r) => toAssociationDto(r))}
      />
    </div>
  );
}

export default function DoctorAssociationsPage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </main>
  );
}
