"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Phone,
  Send,
  UserRound,
} from "lucide-react";
import type { OpenSlotDay, RiskVisit } from "@docbook/business-logic";
import { formatDateKey, formatIstDay, formatIstTime } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const RISK_COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "when", header: "Visit" },
  { id: "doctor", header: "Doctor" },
  { id: "risk", header: "Risk" },
  { id: "why", header: "Why" },
  { id: "state", header: "Status" },
  { id: "actions", header: "Actions", actions: true },
];

const SLOT_COLUMNS: DataListColumn[] = [
  { id: "date", header: "Date" },
  { id: "doctor", header: "Doctor" },
  { id: "free", header: "Free slots", align: "right" },
  { id: "times", header: "Times" },
  { id: "waiting", header: "Waiting", align: "right" },
  { id: "names", header: "Who is waiting" },
  { id: "recall", header: "On the recall list", align: "right" },
];

const RISK_TONE = {
  high: "bg-hue-rose-soft text-hue-rose",
  medium: "bg-hue-amber-soft text-hue-amber",
  low: "bg-hue-mint-soft text-hue-mint",
} as const;

async function post(url: string, body: unknown) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message ?? "Something went wrong.");
  return j;
}

/** Upcoming visits with their no-show risk; ask the patient to confirm in one tap. */
export function RiskList({
  api,
  visits,
  showDoctor = false,
}: {
  api: string;
  visits: RiskVisit[];
  showDoctor?: boolean;
}) {
  const [done, setDone] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function nudge(id: string) {
    setBusy(id);
    try {
      await post(`${api}/no-show`, { appointmentId: id });
      setDone((d) => ({ ...d, [id]: "Asked to confirm" }));
    } catch (e) {
      setErr((x) => ({
        ...x,
        [id]: e instanceof Error ? e.message : "Could not send.",
      }));
    } finally {
      setBusy(null);
    }
  }

  const controls = (v: RiskVisit) => (
    <>
      {v.phone ? (
        <a
          href={`tel:${v.phone}`}
          className="uv-btn-ghost h-8 px-2 text-xs"
          aria-label={`Call ${v.patientName}`}
        >
          <Phone className="size-3.5" aria-hidden />
          Call
        </a>
      ) : null}
      {v.confirmed ? (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-hue-mint">
          <CheckCircle2 className="size-3.5" aria-hidden />
          Confirmed
        </span>
      ) : done[v.appointmentId] || v.nudgedAt ? (
        <span className="text-xs text-muted-foreground">
          {done[v.appointmentId] ?? "Asked to confirm"}
        </span>
      ) : (
        <button
          type="button"
          className="uv-btn-secondary h-8 px-3 text-xs"
          disabled={busy === v.appointmentId}
          onClick={() => void nudge(v.appointmentId)}
        >
          <Send className="size-3.5" aria-hidden />
          Ask to confirm
        </button>
      )}
    </>
  );

  return (
    <DataList
      listId={showDoctor ? "clinic-no-show-risk" : "doctor-no-show-risk"}
      label="Visits and no-show risk"
      columns={RISK_COLUMNS.filter((c) => showDoctor || c.id !== "doctor")}
      cardsClassName="flex flex-col gap-2"
      rows={visits.map((v) => ({
        id: v.appointmentId,
        cells: {
          patient: { v: v.patientName },
          when: { v: `${formatIstDay(v.startsAt)}, ${formatIstTime(v.startsAt)}`, sort: v.startsAt },
          doctor: { v: v.doctorName },
          risk: { v: v.level === "high" ? "High risk" : v.level === "medium" ? "Some risk" : "Low risk", sort: v.score },
          why: { v: v.reasons.join(", ") || null },
          state: { v: v.confirmed ? "Confirmed" : done[v.appointmentId] || v.nudgedAt ? "Asked to confirm" : "Not confirmed" },
          actions: { v: null, node: <span className="flex items-center gap-2">{controls(v)}</span> },
        },
        card: (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-sm">
            <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${RISK_TONE[v.level]}`}>
              {v.level === "low" ? <CheckCircle2 className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
            </span>
            <span className="flex min-w-48 flex-1 flex-col">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{v.patientName}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${RISK_TONE[v.level]}`}>
                  {v.level === "high" ? "High risk" : v.level === "medium" ? "Some risk" : "Low risk"}
                </span>
              </span>
              <span className="text-xs text-muted-foreground">
                {formatIstDay(v.startsAt)}, {formatIstTime(v.startsAt)}
                {showDoctor ? ` · ${v.doctorName}` : ""}
                {v.reasons.length ? ` · ${v.reasons.join(" · ")}` : ""}
              </span>
            </span>
            <span className="ml-12 flex items-center gap-2 sm:ml-0">{controls(v)}</span>
            {err[v.appointmentId] ? (
              <p role="alert" className="basis-full text-xs text-destructive">
                {err[v.appointmentId]}
              </p>
            ) : null}
          </div>
        ),
      }))}
    />
  );
}

/** Free slots per doctor and day, with who is waiting for that day. */
export function OpenSlotsList({
  api,
  days,
  showDoctor = false,
}: {
  api: string;
  days: OpenSlotDay[];
  showDoctor?: boolean;
}) {
  const [pick, setPick] = useState<Record<string, string>>({});
  const [offered, setOffered] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function offer(waitlistId: string, startsAt: string) {
    setBusy(waitlistId);
    try {
      await post(`${api}/open-slots`, { waitlistId, startsAt });
      setOffered((o) => ({ ...o, [waitlistId]: startsAt }));
    } catch (e) {
      setErr((x) => ({
        ...x,
        [waitlistId]: e instanceof Error ? e.message : "Could not send.",
      }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <DataList
      listId={showDoctor ? "clinic-open-slots" : "doctor-open-slots"}
      label="Free slots"
      columns={SLOT_COLUMNS.filter((c) => showDoctor || c.id !== "doctor")}
      cardsClassName="flex flex-col gap-3"
      rows={days.map((d) => {
        const key = `${d.doctorSlug}:${d.date}`;
        return {
          id: key,
          cells: {
            date: { v: formatDateKey(d.date), sort: d.date },
            doctor: { v: d.doctorName },
            free: { v: d.free },
            times: { v: d.slots.map((s) => formatIstTime(s)).join(", ") },
            waiting: { v: d.waitlist.length },
            names: { v: d.waitlist.map((w) => w.patientName).join(", ") || null },
            recall: { v: d.recallCount },
          },
          card: (
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hue-sky-soft text-hue-sky">
                  <CalendarPlus className="size-4" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">
                    {formatDateKey(d.date)}
                    {showDoctor ? ` · ${d.doctorName}` : ""}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {d.free} free slot{d.free === 1 ? "" : "s"} · {d.waitlist.length} waiting
                    {d.recallCount ? ` · ${d.recallCount} on the recall list` : ""}
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {d.slots.slice(0, 12).map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1 rounded-full bg-hue-sky-soft px-2 py-0.5 text-xs tabular-nums text-hue-sky"
                  >
                    <Clock className="size-3" aria-hidden />
                    {formatIstTime(s)}
                  </span>
                ))}
                {d.slots.length > 12 ? <span className="text-xs text-muted-foreground">+{d.slots.length - 12} more</span> : null}
              </div>
              {d.waitlist.length ? (
                <ul className="flex flex-col gap-1.5 border-t border-border pt-2">
                  {d.waitlist.map((w) => {
                    const sent = offered[w.id] ?? w.offeredFor;
                    const chosen = pick[w.id] ?? d.slots[0]!;
                    return (
                      <li key={w.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <UserRound className="size-4 text-hue-lavender" aria-hidden />
                        <span className="min-w-0 flex-1 font-medium">{w.patientName}</span>
                        {sent ? <span className="text-xs text-muted-foreground">Offered {formatIstTime(sent)}</span> : null}
                        <select
                          aria-label={`Slot to offer ${w.patientName}`}
                          className="uv-input h-8 w-auto text-xs"
                          value={chosen}
                          onChange={(e) => setPick((p) => ({ ...p, [w.id]: e.target.value }))}
                        >
                          {d.slots.map((s) => (
                            <option key={s} value={s}>
                              {formatIstTime(s)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="uv-btn-primary h-8 px-3 text-xs"
                          disabled={busy === w.id}
                          onClick={() => void offer(w.id, chosen)}
                        >
                          <Send className="size-3.5" aria-hidden />
                          {sent ? "Offer again" : "Offer slot"}
                        </button>
                        {err[w.id] ? (
                          <p role="alert" className="basis-full text-xs text-destructive">
                            {err[w.id]}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          ),
        };
      })}
    />
  );
}
