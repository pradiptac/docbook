import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listScheduleExceptions,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AppShell } from "@/components/layout/app-shell";
import { ExceptionsClient } from "./exceptions-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/schedule-exceptions");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const exceptions = await listScheduleExceptions(prisma, ctx.me.user.id);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Doctor</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Schedule exceptions
        </h1>
        <p className="text-muted-foreground">
          Block holidays or leave so patients cannot book those days.
        </p>
      </div>
      <Link
        href="/doctor"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to doctor dashboard
      </Link>
      <div className="uv-fade-up-delay uv-panel p-6">
        <ExceptionsClient initialExceptions={exceptions} />
      </div>
    </>
  );
}

export default function DoctorScheduleExceptionsPage() {
  return (
    <AppShell area="doctor">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </AppShell>
  );
}
