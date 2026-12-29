"use client";

import { useState } from "react";
import Link from "next/link";
import { BellRing, CalendarClock, Check, ChevronRight, History, Phone } from "lucide-react";
import type { MyPatient } from "@docbook/business-logic";
import { EntityAvatar } from "@/components/admin/people-ui";
import { formatDate, formatIstDateTime } from "@/lib/format-ist";
import { tagTone } from "@/lib/tag-tone";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Patient" },
  { id: "phone", header: "Phone" },
  { id: "visits", header: "Visits", align: "right" },
  { id: "last", header: "Last visit" },
  { id: "next", header: "Next visit" },
  { id: "follow", header: "Follow-up due" },
  { id: "state", header: "Status" },
  { id: "tags", header: "Your tags" },
  { id: "actions", header: "Reminder", actions: true },
];

const STATE: Record<MyPatient["state"], { label: string; cls: string }> = {
  upcoming: { label: "Upcoming visit", cls: "bg-hue-lavender-soft text-hue-lavender" },
  overdue: { label: "Follow-up overdue", cls: "bg-hue-amber-soft text-hue-amber" },
  due: { label: "Follow-up due", cls: "bg-hue-teal-soft text-hue-teal" },
  lapsed: { label: "Not seen lately", cls: "bg-muted text-muted-foreground" },
  active: { label: "Recent", cls: "bg-hue-mint-soft text-hue-mint" },
};

const day = (iso: string) => formatDate(iso);
const dayTime = (iso: string) => formatIstDateTime(iso);

export const patientHref = (key: string) => `/doctor/patients/${encodeURIComponent(key)}`;

export function PatientList({ patients, canRemind = true }: { patients: MyPatient[]; canRemind?: boolean }) {
  const [sent, setSent] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function remind(p: MyPatient) {
    setBusy(p.key);
    const res = await fetch("/api/v1/me/patients/recall", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ patientUserId: p.patientUserId, familyMemberId: p.familyMemberId }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setSent((s) => ({ ...s, [p.key]: res?.ok ? "Reminder sent" : (body.message ?? "Could not send") }));
    setBusy(null);
  }

  if (!patients.length) {
    return (
      <div className="uv-panel p-8 text-center text-sm text-muted-foreground">
        No patients here yet. Anyone who books with you shows up in this list.
      </div>
    );
  }

  return (
    <DataList
      listId="doctor-patients"
      label="Patients"
      columns={COLUMNS}
      cardsClassName="uv-panel divide-y divide-border"
      rows={patients.map((p) => {
        const s = STATE[p.state];
        const recent = p.visits > 0 && !p.canRecall && p.lastRecallAt;
        const note = sent[p.key];
        const reminder =
          p.visits === 0 || !canRemind ? null : note ? (
            <span className="inline-flex items-center gap-1 text-xs text-brand">
              <Check className="size-3.5" aria-hidden /> {note}
            </span>
          ) : recent ? (
            <span className="text-xs text-muted-foreground">Reminded {day(p.lastRecallAt!)}</span>
          ) : p.state !== "upcoming" ? (
            <button
              type="button"
              disabled={busy === p.key}
              onClick={() => void remind(p)}
              className="uv-btn-secondary h-8 gap-1.5 px-3 text-xs disabled:opacity-50"
            >
              <BellRing className="size-3.5" aria-hidden />
              Send reminder
            </button>
          ) : null;
        return {
          id: p.key,
          cells: {
            name: {
              v: p.name,
              node: (
                <Link href={patientHref(p.key)} className="font-medium hover:text-brand">
                  {p.name}
                </Link>
              ),
            },
            phone: { v: p.phone },
            visits: { v: p.visits },
            last: { v: p.lastVisit ? day(p.lastVisit) : null, sort: p.lastVisit },
            next: { v: p.nextVisit ? dayTime(p.nextVisit) : null, sort: p.nextVisit },
            follow: { v: p.followUpDue ? day(p.followUpDue) : null, sort: p.followUpDue },
            state: { v: s.label, node: <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span> },
            tags: { v: p.tags.join(", ") || null },
            actions: { v: null, node: reminder },
          },
          keywords: p.phone?.replace(/\D/g, ""),
          card: (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <Link
                href={patientHref(p.key)}
                className="group flex min-w-0 flex-1 items-center gap-3 max-sm:basis-full rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <EntityAvatar name={p.name} kind="patient" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium group-hover:text-brand">{p.name}</span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    {p.nextVisit ? (
                      <span className="inline-flex items-center gap-1 text-hue-lavender">
                        <CalendarClock className="size-3.5" aria-hidden />
                        Next {dayTime(p.nextVisit)}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1">
                      <History className="size-3.5" aria-hidden />
                      {p.visits ? `${p.visits} ${p.visits === 1 ? "visit" : "visits"} · last ${day(p.lastVisit!)}` : "First visit"}
                    </span>
                    {p.followUpDue ? <span>Follow-up {day(p.followUpDue)}</span> : null}
                  </span>
                  {p.tags.length ? (
                    <span className="mt-1 flex flex-wrap gap-1">
                      {p.tags.map((t) => (
                        <span key={t} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${tagTone(t)}`}>
                          {t}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </span>
              </Link>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>
              {p.phone ? (
                <a href={`tel:${p.phone}`} className="uv-btn-ghost h-8 px-2 text-xs" aria-label={`Call ${p.name}`}>
                  <Phone className="size-3.5" aria-hidden />
                </a>
              ) : null}
              {reminder}
              <Link href={patientHref(p.key)} className="uv-btn-ghost h-8 px-2 max-sm:hidden" aria-label={`Open ${p.name}`}>
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
          ),
        };
      })}
    />
  );
}
