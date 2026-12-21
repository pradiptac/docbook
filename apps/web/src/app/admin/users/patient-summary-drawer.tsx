"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import {
  BarChart3,
  CalendarCheck,
  CalendarDays,
  History,
  ShieldCheck,
  Umbrella,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AdminPatientSummary } from "@/app/api/v1/admin/users/[id]/patient-summary/summary";
import { EntityAvatar } from "@/components/admin/people-ui";
import { Badge } from "@/components/ui/badge";
import { HUE_BAR, HUE_TILE, hueFor, type Hue } from "@/lib/hues";
import { fmtDate } from "@/lib/status";
import { cn } from "@/lib/utils";

const RELATION_LABEL: Record<string, string> = {
  PARENT: "Parent",
  SPOUSE: "Spouse",
  CHILD: "Child",
  OTHER: "Other",
};

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: AdminPatientSummary };

/** Icon tile on the left, text on the right. */
function FactCard({
  icon: Icon,
  hue,
  label,
  children,
}: {
  icon: LucideIcon;
  hue: Hue;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
      <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-lg", HUE_TILE[hue])}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="truncate text-sm font-semibold">{children}</div>
      </div>
    </div>
  );
}

/** A card with its icon beside the heading, and content below. */
function Section({
  icon: Icon,
  hue,
  title,
  children,
}: {
  icon: LucideIcon;
  hue: Hue;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center gap-2.5">
        <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-lg", HUE_TILE[hue])}>
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function VisitBars({ months }: { months: AdminPatientSummary["visitsByMonth"] }) {
  const max = Math.max(1, ...months.map((m) => m.count));
  const total = months.reduce((s, m) => s + m.count, 0);
  return (
    <div>
      <ol className="flex h-24 items-end gap-2" aria-label={`${total} visits in the last six months`}>
        {months.map((m) => (
          <li key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[11px] font-medium tabular-nums text-muted-foreground">{m.count}</span>
            <span
              aria-hidden
              className={cn("w-full max-w-7 rounded-t-md", m.count ? HUE_BAR.sky : "bg-muted")}
              style={{ height: `${Math.max(6, (m.count / max) * 64)}px` }}
            />
            <span className="text-[11px] text-muted-foreground">
              {m.label}
              <span className="sr-only">: {m.count} visits</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SummaryBody({ data }: { data: AdminPatientSummary }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <FactCard icon={CalendarDays} hue="teal" label="Appointments">
          <span className="tabular-nums">{data.totalAppointments}</span>
        </FactCard>
        <FactCard icon={ShieldCheck} hue="lavender" label="ABHA">
          {data.abha.linked ? (data.abha.verified ? "Linked, verified" : "Linked") : "Not linked"}
        </FactCard>
        <FactCard icon={History} hue="sky" label="Last visit">
          {data.lastVisitAt ? fmtDate(data.lastVisitAt) : "None yet"}
        </FactCard>
        <FactCard icon={CalendarCheck} hue="mint" label="Next visit">
          {data.nextVisitAt ? fmtDate(data.nextVisitAt) : "None booked"}
        </FactCard>
      </div>

      <Section icon={BarChart3} hue="sky" title="Visits in the last 6 months">
        <VisitBars months={data.visitsByMonth} />
      </Section>

      <Section icon={Users} hue="peach" title={`Family members (${data.familyMembers.length})`}>
        {data.familyMembers.length === 0 ? (
          <p className="text-sm text-muted-foreground">No family members added.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {data.familyMembers.map((f) => (
              <li key={f.id} className="flex items-center gap-2.5">
                <EntityAvatar name={f.name} hue={hueFor(f.name)} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm">{f.name}</span>
                <Badge tone={hueFor(f.relationship)}>{RELATION_LABEL[f.relationship] ?? f.relationship}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section icon={Umbrella} hue="amber" title="Insurance">
        {data.insurance.onFile ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="mint">On file</Badge>
            {data.insurance.insurers.map((name) => (
              <Badge key={name} tone={hueFor(name)}>
                {name}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No policy on file.</p>
        )}
      </Section>

      <p className="text-xs text-muted-foreground">
        Read-only summary. Clinical notes and records are not shown to admins.
      </p>
    </div>
  );
}

function SummaryLoader({ userId }: { userId: string }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/v1/admin/users/${encodeURIComponent(userId)}/patient-summary`, {
      credentials: "include",
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as
          | (AdminPatientSummary & { message?: string })
          | null;
        if (!res.ok || !body) {
          setState({ kind: "error", message: body?.message ?? "Could not load the summary." });
          return;
        }
        setState({ kind: "ready", data: body });
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setState({ kind: "error", message: "Could not load the summary." });
      });
    return () => ctrl.abort();
  }, [userId]);

  if (state.kind === "loading") {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        <p className="sr-only">Loading summary…</p>
        <div className="grid grid-cols-2 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-32 animate-pulse rounded-xl bg-muted" />
        <div className="h-20 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <p role="alert" className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
        {state.message}
      </p>
    );
  }
  return <SummaryBody data={state.data} />;
}

/** Read-only patient summary drawer. Data loads when it opens. */
export function PatientSummaryDrawer({
  patient,
  open,
  onClose,
}: {
  /** Kept after closing so the exit animation still has content. */
  patient: { id: string; name: string; email: string } | null;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog.Root
      open={open && patient !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="db-modal-backdrop fixed inset-0 z-50 bg-black/30" />
        <Dialog.Popup className="db-drawer-right fixed inset-y-0 right-0 z-50 flex w-full max-w-[26rem] flex-col gap-4 overflow-y-auto border-l border-border bg-background p-4 shadow-xl outline-none">
          {patient ? (
            <>
              <div className="flex items-center gap-3">
                <EntityAvatar name={patient.name} kind="patient" size="lg" />
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="truncate font-heading text-lg font-semibold">
                    {patient.name}
                  </Dialog.Title>
                  <Dialog.Description className="truncate text-sm text-muted-foreground">
                    Patient summary · {patient.email}
                  </Dialog.Description>
                </div>
                <Dialog.Close
                  aria-label="Close summary"
                  className="db-press inline-flex size-9 shrink-0 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-foreground/[.06]"
                >
                  <X className="size-4" aria-hidden />
                </Dialog.Close>
              </div>
              <SummaryLoader key={patient.id} userId={patient.id} />
            </>
          ) : null}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
