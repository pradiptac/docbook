"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Flag, ListChecks, NotebookPen, UserRound } from "lucide-react";
import type { TourismNoteDto, TourismStatus } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { useT } from "@/components/i18n/locale-provider";
import { rupees } from "@/components/offers/money";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDateKey, formatDateTime, istDateKey } from "@/lib/format-ist";
import { callTourism, TOURISM_STATUS_LOOK, TourismCard, type TourismResult } from "./parts";

export const AREA =
  "min-h-20 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20";

/** One change at a time, then the page is read again. */
export function useSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(work: Promise<TourismResult<unknown>>): Promise<boolean> {
    setBusy(true);
    setError(null);
    const res = await work;
    setBusy(false);
    if (!res.ok) setError(res.message);
    router.refresh();
    return res.ok;
  }
  const alert: ReactNode = error ? (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  ) : null;
  return { busy, save, alert };
}

/** Moves the lifecycle allows staff from here, and nothing else. */
export function StatusCard({
  caseId,
  next,
  pausedFrom,
  feeBackPaise,
}: {
  caseId: string;
  next: TourismStatus[];
  pausedFrom: TourismStatus | null;
  /** What the patient gets back of a paid coordination fee when staff cancel now. */
  feeBackPaise: number | null;
}) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  const [ending, setEnding] = useState<"CLOSED" | "CANCELLED" | null>(null);
  const [reason, setReason] = useState("");

  async function move(to: TourismStatus, closureReason?: string) {
    const label = t(`tourism.status.${to}`);
    const ends = to === "CLOSED" || to === "CANCELLED";
    if (ends && !(await confirm({ title: t("tourism.moveTitle", { status: label }), description: [t("tourism.endBody"), to === "CANCELLED" && feeBackPaise ? t("tourism.fee.deskCancelBack", { amount: rupees(feeBackPaise) }) : null].filter(Boolean).join(" "), confirmLabel: label, cancelLabel: t("tourism.keepIt"), destructive: to === "CANCELLED" }))) return;
    if (await save(callTourism(t, "POST", `cases/${caseId}/status`, { to, closureReason, ...(to === "CANCELLED" ? { cancelRefundPaise: feeBackPaise } : {}) }))) setEnding(null);
  }

  return (
    <TourismCard icon={ListChecks} hue="teal" title={t("tourism.moveTo")} hint={t("tourism.moveHint")}>
      {dialog}
      <div className="flex flex-wrap gap-2">
        {next.map((to) => {
          const Icon = TOURISM_STATUS_LOOK[to].icon;
          const ends = to === "CLOSED" || to === "CANCELLED";
          return (
            <button
              key={to}
              type="button"
              disabled={busy}
              aria-expanded={ends ? ending === to : undefined}
              className={`${to === "PAUSED" || to === "CANCELLED" ? "uv-btn-ghost" : "uv-btn-secondary"} h-9 gap-1.5 px-3 text-sm max-md:min-h-11`}
              onClick={() => (ends ? setEnding(ending === to ? null : to) : void move(to))}
            >
              <Icon className="size-4" aria-hidden />
              {to === pausedFrom ? t("tourism.resume") : t(`tourism.status.${to}`)}
            </button>
          );
        })}
      </div>
      {ending ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="end-reason" className="text-sm font-medium">
            {t("tourism.reasonLabel")}
          </label>
          <textarea id="end-reason" className={AREA} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          <button type="button" disabled={busy} className="uv-btn-primary h-9 w-fit px-4 text-sm max-md:min-h-11" onClick={() => void move(ending, reason)}>
            {t(`tourism.status.${ending}`)}
          </button>
        </div>
      ) : null}
      {alert}
    </TourismCard>
  );
}

export function NextStepCard({ caseId, nextAction, due, urgent, open }: { caseId: string; nextAction: string | null; due: string | null; urgent: boolean; open: boolean }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const [text, setText] = useState(nextAction ?? "");
  const [day, setDay] = useState(due ?? "");
  const patch = (body: object) => save(callTourism(t, "PATCH", `desk/cases/${caseId}`, body));
  const today = istDateKey();

  if (!open) {
    return nextAction ? (
      <TourismCard icon={ArrowRight} hue="amber" title={t("tourism.nextStep")}>
        <p className="text-sm break-words whitespace-pre-line">
          {nextAction}
          {due ? ` (${formatDateKey(due)})` : ""}
        </p>
      </TourismCard>
    ) : null;
  }
  return (
    <TourismCard icon={ArrowRight} hue="amber" title={t("tourism.nextStep")} hint={t("tourism.nextStepHint")}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void patch({ nextAction: text, nextActionDue: text.trim() ? day || null : null });
        }}
      >
        <textarea aria-label={t("tourism.nextStep")} className={AREA} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="next-due" className="text-sm font-medium">
            {t("tourism.due")}
          </label>
          <DateField id="next-due" value={day} min={due && due < today ? due : today} onChange={setDay} />
        </div>
        <button type="submit" disabled={busy || (text === (nextAction ?? "") && day === (due ?? ""))} className="uv-btn-primary h-9 w-fit px-4 text-sm max-md:min-h-11">
          {t("tourism.save")}
        </button>
      </form>
      <label className="flex items-center gap-2.5 border-t border-border pt-3 text-sm max-md:min-h-11">
        <input type="checkbox" className="size-4 accent-brand" checked={urgent} disabled={busy} onChange={(e) => void patch({ urgent: e.target.checked })} />
        <Flag className="size-4 text-hue-rose" aria-hidden />
        {t("tourism.markUrgent")}
      </label>
      {alert}
    </TourismCard>
  );
}

export function CoordinatorCard({ caseId, current, name, people }: { caseId: string; current: string | null; name: string | null; people: { id: string; name: string; openCases: number }[] | null }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const known = people?.some((p) => p.id === current) ? current! : "";
  const [picked, setPicked] = useState(known);
  return (
    <TourismCard icon={UserRound} hue="sky" title={t("tourism.coordinatorStaff")}>
      <p className="text-sm">{name ?? t("tourism.noCoordinator")}</p>
      {people ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save(callTourism(t, "PUT", `desk/cases/${caseId}/coordinator`, { coordinatorUserId: picked || null }));
          }}
        >
          <select aria-label={t("tourism.coordinatorStaff")} className="uv-field h-9 min-w-0 flex-1 text-sm max-md:min-h-11" value={picked} onChange={(e) => setPicked(e.target.value)}>
            <option value="">{t("tourism.noCoordinator")}</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({t("tourism.openCount", { count: p.openCases })})
              </option>
            ))}
          </select>
          <button type="submit" disabled={busy || (picked || null) === current} className="uv-btn-primary h-9 shrink-0 px-4 text-sm max-md:min-h-11">
            {t("tourism.assign")}
          </button>
        </form>
      ) : null}
      {alert}
    </TourismCard>
  );
}

export function NotesCard({ caseId, notes, open }: { caseId: string; notes: TourismNoteDto[]; open: boolean }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const [text, setText] = useState("");
  return (
    <TourismCard icon={NotebookPen} hue="lavender" title={t("tourism.notes")} hint={t("tourism.notesHint")}>
      {open ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save(callTourism(t, "POST", `desk/cases/${caseId}/notes`, { body: text })).then((ok) => {
              if (ok) setText("");
            });
          }}
        >
          <textarea aria-label={t("tourism.newNote")} placeholder={t("tourism.newNote")} className={AREA} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" disabled={busy || !text.trim()} className="uv-btn-secondary h-9 w-fit px-4 text-sm max-md:min-h-11">
            {t("tourism.addNote")}
          </button>
        </form>
      ) : null}
      {alert}
      {notes.length ? (
        <ul className="flex flex-col gap-2.5">
          {notes.map((n) => (
            <li key={n.id} className="rounded-xl bg-muted/60 px-3 py-2">
              <p className="text-sm break-words whitespace-pre-line">{n.body ?? t("tourism.erased")}</p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {[n.authorName, formatDateTime(n.createdAt)].filter(Boolean).join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("tourism.noNotes")}</p>
      )}
    </TourismCard>
  );
}
