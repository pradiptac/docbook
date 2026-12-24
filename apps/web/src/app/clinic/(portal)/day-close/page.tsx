import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  cashDay,
  getMemberClinic,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { PageHeader } from "@/components/ui/page-header";
import { DayCloseBoard } from "@/components/clinic-ops/day-close-board";
import { formatDateKey } from "@/lib/format-ist";

type SP = Promise<{ date?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/day-close");
  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }
  const clinic = await getMemberClinic(prisma, ctx.me.user.id);
  const gate = clinicPortalGate({
    roles: ctx.roles,
    hasClinic: clinic != null,
    branchCount: clinic?.branches.length ?? 0,
  });
  if (gate.action === "redirect") redirect(gate.href);
  const day = await cashDay(prisma, ctx.me.user.id, sp.date).catch(() => null);
  if (!day) redirect("/forbidden?reason=clinic-staff");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-base font-semibold">
          {formatDateKey(day.date)}
          {day.date === day.today ? " (today)" : ""}
        </h2>
        <Link
          href={`/clinic/day-close?date=${day.prev}`}
          className="uv-btn-ghost inline-flex h-9 items-center gap-1 px-3 text-sm"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Previous day
        </Link>
        {day.next ? (
          <Link
            href={
              day.next === day.today
                ? "/clinic/day-close"
                : `/clinic/day-close?date=${day.next}`
            }
            className="uv-btn-ghost inline-flex h-9 items-center gap-1 px-3 text-sm"
          >
            Next day
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      <DayCloseBoard day={day} />
    </div>
  );
}

export default function DayClosePage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <PageHeader
        title="Day close"
        description="Record fees paid at the desk, then count the cash and close the day."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
