import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, ClipboardList, UserRound } from "lucide-react";
import { prisma } from "@docbook/database";
import { listDoctorPrograms, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/format-ist";
import {
  PROGRAM_LOOK,
  STATUS_LOOK,
} from "@/components/engagement/program-meta";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "programme", header: "Programme" },
  { id: "status", header: "Status" },
  { id: "target", header: "On target (%)", align: "right" },
  { id: "last", header: "Last reading" },
  { id: "logged", header: "Last logged" },
  { id: "actions", header: "Visit", actions: true },
];

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/programs");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const rows = await listDoctorPrograms(prisma, ctx.me.user.id, undefined, 1000);
  if (!rows.length) {
    return (
      <EmptyState
        icon={<ClipboardList aria-hidden />}
        title="No one on a programme yet"
        description="Start one from the consult screen: set targets for sugar, blood pressure, weight or thyroid, and the patient logs readings at home."
      />
    );
  }
  const counts = rows.reduce<Record<string, number>>(
    (a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }),
    {},
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(STATUS_LOOK) as Array<keyof typeof STATUS_LOOK>).map(
          (k) =>
            counts[k] ? (
              <span
                key={k}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_LOOK[k].chip}`}
              >
                {STATUS_LOOK[k].label} {counts[k]}
              </span>
            ) : null,
        )}
      </div>
      <DataList
        listId="doctor-programs"
        label="Patients on a programme"
        columns={COLUMNS}
        cardsClassName="flex flex-col gap-2.5"
        rows={rows.map((p) => {
          const look = PROGRAM_LOOK[p.kind];
          const Icon = look.icon;
          const worst = p.metrics.filter((m) => m.inTargetPct != null).sort((a, b) => a.inTargetPct! - b.inTargetPct!)[0];
          return {
            id: p.id,
            cells: {
              patient: { v: p.patientName },
              programme: { v: p.label },
              status: { v: STATUS_LOOK[p.status].label },
              target: { v: worst?.inTargetPct, node: worst ? `${worst.label} ${worst.inTargetPct}%` : undefined },
              last: { v: p.metrics[0]?.last?.text },
              logged: {
                v: p.lastLoggedAt ? formatDate(p.lastLoggedAt) : null,
                sort: p.lastLoggedAt ? new Date(p.lastLoggedAt).getTime() : null,
              },
              actions: {
                v: null,
                node: p.appointmentId ? (
                  <Link href={`/doctor/consult/${p.appointmentId}`} className="uv-btn-ghost h-9 text-sm">
                    Open visit
                  </Link>
                ) : undefined,
              },
            },
            card: (
              <div className="uv-panel flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${look.tile}`}>
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      <UserRound className="size-3.5 text-muted-foreground" aria-hidden />
                      {p.patientName}
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_LOOK[p.status].chip}`}>
                        {STATUS_LOOK[p.status].label}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {p.label}
                      {worst ? ` · ${worst.label} ${worst.inTargetPct}% on target` : ""}
                      {p.metrics[0]?.last ? ` · last ${p.metrics[0].last.text}` : ""}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarCheck className="size-3.5 shrink-0" aria-hidden />
                      {p.lastLoggedAt ? `Last logged ${formatDate(p.lastLoggedAt)}` : "Nothing logged yet"}
                    </span>
                  </div>
                </div>
                {p.appointmentId ? (
                  <Link href={`/doctor/consult/${p.appointmentId}`} className="uv-btn-ghost h-9 text-sm">
                    Open visit
                  </Link>
                ) : null}
              </div>
            ),
          };
        })}
      />
    </div>
  );
}

export default function DoctorProgramsPage() {
  return (
    <>
      <PageHeader
        title="Health programmes"
        description="Patients logging readings at home against your targets. Off target and not logging first."
      />
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </>
  );
}
