"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Activity,
  CalendarCheck2,
  FileImage,
  FileText,
  FlaskConical,
  HeartPulse,
  Pill,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { istDateKey, formatDate, formatDateKey } from "@/lib/format-ist";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DataList } from "@/components/ui/data-list/data-list";
import { DateField } from "@/components/forms/date-field";
import { ReportValuesButton } from "@/components/engagement/report-values";
import { AskDoctorButton } from "@/components/engagement/report-reviews";
import { HUE_TILE, hueFor, type Hue } from "@/lib/hues";

const TYPE_HUE: Record<"visit" | "prescription" | "record" | "lab", Hue> = {
  visit: "teal",
  prescription: "lavender",
  record: "sky",
  lab: "peach",
};

type RecordRow = {
  id: string;
  kind: string;
  title: string;
  recordDate: string;
  contentType: string;
  sizeBytes: number;
  source: string;
  sharedWithDoctors: boolean;
  familyMemberId: string | null;
  url: string;
};
type Vital = {
  id: string;
  type: VitalType;
  value: number;
  value2: number | null;
  context: string | null;
  note: string | null;
  takenAt: string;
  familyMemberId: string | null;
  /** Set when the doctor, assistant or clinic desk took it. */
  recordedBy?: string | null;
};
type TimelineItem = {
  id: string;
  at: string;
  type: "visit" | "prescription" | "record" | "lab";
  title: string;
  subtitle: string | null;
  href: string | null;
  familyMemberId: string | null;
};
type Data = { records: RecordRow[]; usedBytes: number; quotaBytes: number; timeline: TimelineItem[]; vitals: Vital[] };
export type FamilyOption = { id: string; name: string; self: boolean };

const KINDS = ["lab_report", "scan", "prescription", "bill", "discharge", "other"] as const;
type VitalType = "bp" | "sugar" | "weight" | "pulse" | "temp" | "spo2";
const VITALS: { type: VitalType; unit: string }[] = [
  { type: "bp", unit: "mmHg" },
  { type: "sugar", unit: "mg/dL" },
  { type: "weight", unit: "kg" },
  { type: "pulse", unit: "bpm" },
  { type: "temp", unit: "°F" },
  { type: "spo2", unit: "%" },
];

const mb = (n: number) => `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
const day = (iso: string) => (iso.length === 10 ? formatDateKey(iso) : formatDate(iso));

/** Tiny trend line for one vital. */
function Sparkline({ points }: { points: number[] }) {
  if (points.length < 2) return <div className="h-8" aria-hidden />;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const w = 120;
  const h = 32;
  const d = points
    .map((p, i) => `${((i / (points.length - 1)) * w).toFixed(1)},${(h - 3 - ((p - min) / span) * (h - 6)).toFixed(1)}`)
    .join(" ");
  const last = d.split(" ").at(-1)!.split(",");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full" aria-hidden preserveAspectRatio="none">
      <polyline points={d} fill="none" className="stroke-brand" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={3} className="fill-brand" />
    </svg>
  );
}

async function fetchRecords(member: string): Promise<Data | null> {
  try {
    const res = await fetch(`/api/v1/me/health-records?member=${encodeURIComponent(member)}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as Data;
  } catch {
    return null;
  }
}

/** Runs a mutation and reports whether it succeeded (network errors count as failure). */
async function mutate(url: string, init: RequestInit): Promise<boolean> {
  try {
    const res = await fetch(url, init);
    return res.ok;
  } catch {
    return false;
  }
}

export function HealthRecordBoard({ family }: { family: FamilyOption[] }) {
  const t = useT();
  const [tab, setTab] = useState<"timeline" | "files" | "vitals">("timeline");
  const [member, setMember] = useState("all");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const load = useCallback(async (m: string) => {
    const next = await fetchRecords(m);
    if (next) {
      setData(next);
      setLoadFailed(false);
    } else {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void load(member), 0);
    return () => clearTimeout(id);
  }, [load, member]);

  const memberName = useCallback(
    (id: string | null) => (id ? family.find((f) => f.id === id)?.name ?? null : null),
    [family],
  );
  const pct = data ? Math.min(100, Math.round((data.usedBytes / data.quotaBytes) * 100)) : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="inline-flex rounded-full border border-border bg-card p-1">
          {(["timeline", "files", "vitals"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`h-8 rounded-full px-3.5 text-sm font-medium transition-colors ${
                tab === k ? "bg-brand text-on-brand shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(`engage.hTab_${k}`)}
            </button>
          ))}
        </div>
        {family.length > 1 ? (
          <select
            className="uv-input h-9 w-auto min-w-40 text-sm"
            value={member}
            onChange={(e) => setMember(e.target.value)}
            aria-label={t("engage.hWhose")}
          >
            <option value="all">{t("engage.hEveryone")}</option>
            {family.map((f) => (
              <option key={f.id} value={f.self ? "self" : f.id}>
                {f.name}
              </option>
            ))}
          </select>
        ) : null}
        {data ? (
          <div className="ms-auto flex min-w-44 flex-col gap-1 text-xs text-muted-foreground">
            <span>{t("engage.hStorage", { used: mb(data.usedBytes), total: mb(data.quotaBytes) })}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${Math.max(pct, 2)}%` }} />
            </span>
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {!data && loadFailed ? (
        <div className="uv-panel flex flex-col items-start gap-2 p-4 text-sm">
          <p className="text-muted-foreground">Couldn&apos;t load your health record right now.</p>
          <button type="button" className="uv-btn-secondary h-9" onClick={() => void load(member)}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">…</p>
      ) : tab === "timeline" ? (
        <Timeline items={data.timeline} memberName={memberName} />
      ) : tab === "files" ? (
        <Files
          data={data}
          family={family}
          memberName={memberName}
          onChange={() => load(member)}
          onError={setError}
        />
      ) : (
        <Vitals vitals={data.vitals} family={family} onChange={() => load(member)} onError={setError} />
      )}
    </div>
  );
}

function Timeline({ items, memberName }: { items: TimelineItem[]; memberName: (id: string | null) => string | null }) {
  const t = useT();
  if (!items.length) {
    return <div className="uv-panel p-6 text-center text-sm text-muted-foreground">{t("engage.hTimelineEmpty")}</div>;
  }
  const icon = { visit: CalendarCheck2, prescription: Pill, record: FileText, lab: FlaskConical };
  return (
    <DataList
      listId="patient-health-timeline"
      label={t("engage.hTab_timeline")}
      cardsClassName="flex flex-col gap-2"
      columns={[
        { id: "date", header: t("engage.hDate") },
        { id: "title", header: t("engage.hTitle") },
        { id: "details", header: t("tourism.details") },
        { id: "for", header: t("engage.hFor") },
      ]}
      rows={items.map((it) => {
        const Icon = icon[it.type];
        const who = memberName(it.familyMemberId);
        const body = (
          <>
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${HUE_TILE[TYPE_HUE[it.type]]}`}>
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{it.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {[day(it.at), it.subtitle, who].filter(Boolean).join(" · ")}
              </span>
            </span>
          </>
        );
        return {
          id: `${it.type}-${it.id}`,
          cells: {
            date: { v: day(it.at), sort: it.at },
            title: {
              v: it.title,
              node: (
                <span className="inline-flex items-center gap-2">
                  <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${HUE_TILE[TYPE_HUE[it.type]]}`}>
                    <Icon className="size-3.5" aria-hidden />
                  </span>
                  {it.href ? (
                    <Link href={it.href} className="font-medium hover:text-brand">
                      {it.title}
                    </Link>
                  ) : (
                    <span className="font-medium">{it.title}</span>
                  )}
                </span>
              ),
            },
            details: { v: it.subtitle },
            for: { v: who },
          },
          card: it.href ? (
              <Link href={it.href} className="uv-panel flex items-center gap-3 px-3.5 py-3 transition-colors hover:border-brand/40">
                {body}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            ) : (
              <div className="uv-panel flex items-center gap-3 px-3.5 py-3">{body}</div>
            ),
        };
      })}
    />
  );
}

function Files({
  data,
  family,
  memberName,
  onChange,
  onError,
}: {
  data: Data;
  family: FamilyOption[];
  memberName: (id: string | null) => string | null;
  onChange: () => Promise<void>;
  onError: (m: string | null) => void;
}) {
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const today = istDateKey();

  async function upload(form: HTMLFormElement) {
    onError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/me/health-records", { method: "POST", body: new FormData(form) }).catch(() => null);
      if (!res) {
        onError(t("engage.saveFailed"));
        return;
      }
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { message?: string } | null;
        onError(j?.message ?? t("engage.saveFailed"));
        return;
      }
      form.reset();
      setOpen(false);
      await onChange();
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, body: Record<string, unknown>) {
    onError(null);
    const ok = await mutate(`/api/v1/me/health-records/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!ok) onError(t("engage.saveFailed"));
    await onChange();
  }

  async function remove(id: string) {
    const sure = await confirm({
      title: t("engage.hDeleteConfirm"),
      confirmLabel: t("engage.delete"),
      cancelLabel: t("common.cancel"),
      destructive: true,
    });
    if (!sure) return;
    onError(null);
    const ok = await mutate(`/api/v1/me/health-records/${id}`, { method: "DELETE" });
    if (!ok) onError(t("engage.saveFailed"));
    await onChange();
  }

  return (
    <div className="flex flex-col gap-3">
      {confirmDialog}
      {open ? (
        <form
          className="uv-panel db-pop-in grid gap-3 p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void upload(e.currentTarget);
          }}
        >
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium">{t("engage.hFile")}</span>
            <input
              ref={fileRef}
              name="file"
              type="file"
              required
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="uv-input h-auto py-2 text-sm file:me-3 file:rounded-full file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:text-brand"
            />
            <span className="text-xs text-muted-foreground">{t("engage.hFileHint")}</span>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("engage.hTitle")}</span>
            <input name="title" maxLength={120} className="uv-input h-10" placeholder={t("engage.hTitlePlaceholder")} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("engage.hKind")}</span>
            <select name="kind" className="uv-input h-10" defaultValue="lab_report">
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`engage.hKind_${k}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("engage.hDate")}</span>
            <DateField name="recordDate" max={today} defaultValue={today} />
          </label>
          {family.length > 1 ? (
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("engage.hFor")}</span>
              <select name="familyMemberId" className="uv-input h-10" defaultValue="">
                {family.map((f) => (
                  <option key={f.id} value={f.self ? "" : f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className="uv-btn-primary h-10">
              <Upload className="size-4" aria-hidden />
              {busy ? t("engage.hUploading") : t("engage.hUpload")}
            </button>
            <button type="button" className="uv-btn-ghost h-10" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="uv-btn-secondary h-10 w-fit">
          <Plus className="size-4" aria-hidden />
          {t("engage.hAddFile")}
        </button>
      )}

      {data.records.length === 0 ? (
        <div className="uv-panel p-6 text-center text-sm text-muted-foreground">{t("engage.hFilesEmpty")}</div>
      ) : (
        <DataList
          listId="patient-health-files"
          label={t("engage.hTab_files")}
          cardsClassName="grid gap-2 sm:grid-cols-2"
          columns={[
            { id: "date", header: t("engage.hDate") },
            { id: "title", header: t("engage.hTitle") },
            { id: "kind", header: t("engage.hKind") },
            { id: "file", header: t("engage.hFile") },
            { id: "for", header: t("engage.hFor") },
            { id: "shared", header: t("table.colShared") },
            { id: "actions", header: t("table.colActions"), actions: true },
          ]}
          rows={data.records.map((r) => {
            const Icon = r.contentType === "application/pdf" ? FileText : FileImage;
            const who = memberName(r.familyMemberId);
            const kind = t(`engage.hKind_${r.kind}` as MessageKey);
            const share = (
              <input
                type="checkbox"
                className="size-3.5 accent-brand"
                checked={r.sharedWithDoctors}
                onChange={(e) => void patch(r.id, { sharedWithDoctors: e.target.checked })}
              />
            );
            const extras = (
              <>
                {r.kind === "lab_report" && r.contentType === "application/pdf" ? (
                  <ReportValuesButton recordId={r.id} onSaved={onChange} />
                ) : null}
                {r.kind !== "bill" ? <AskDoctorButton recordId={r.id} recordTitle={r.title} /> : null}
              </>
            );
            const del = (
              <button
                type="button"
                onClick={() => void remove(r.id)}
                className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label={t("engage.delete")}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            );
            return {
              id: r.id,
              cells: {
                date: { v: day(r.recordDate), sort: r.recordDate },
                title: {
                  v: r.title,
                  node: (
                    <span className="flex flex-col">
                      <a href={r.url} target="_blank" rel="noreferrer" className="font-medium hover:text-brand">
                        {r.title}
                      </a>
                      {r.source === "clinic" ? <span className="text-xs text-brand">{t("engage.hFromClinic")}</span> : null}
                    </span>
                  ),
                },
                kind: { v: kind },
                file: { v: `${r.contentType === "application/pdf" ? "PDF" : "JPG/PNG"} · ${mb(r.sizeBytes)}`, sort: r.sizeBytes },
                for: { v: who },
                shared: {
                  v: t(r.sharedWithDoctors ? "engage.fallsYes" : "engage.fallsAnswerNo"),
                  node: <label className="inline-flex cursor-pointer p-1">{share}<span className="sr-only">{t("engage.hShareDoctors")}</span></label>,
                },
                actions: { v: null, node: <span className="flex items-center gap-2 text-xs">{extras}{del}</span> },
              },
              card: (
              <div className="uv-panel flex items-start gap-3 p-3">
                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${HUE_TILE[hueFor(r.kind)]}`}
                  aria-label={t("engage.hOpen")}
                >
                  <Icon className="size-5" aria-hidden />
                </a>
                <div className="min-w-0 flex-1">
                  <a href={r.url} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium hover:text-brand">
                    {r.title}
                  </a>
                  <p className="truncate text-xs text-muted-foreground">
                    {[kind, day(r.recordDate), mb(r.sizeBytes), who].filter(Boolean).join(" · ")}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    {r.source === "clinic" ? (
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 font-medium text-brand">{t("engage.hFromClinic")}</span>
                    ) : null}
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-muted-foreground">
                      {share}
                      {t("engage.hShareDoctors")}
                    </label>
                    {extras}
                  </div>
                </div>
                {del}
              </div>
              ),
            };
          })}
        />
      )}
    </div>
  );
}

function Vitals({
  vitals,
  family,
  onChange,
  onError,
}: {
  vitals: Vital[];
  family: FamilyOption[];
  onChange: () => Promise<void>;
  onError: (m: string | null) => void;
}) {
  const t = useT();
  const [type, setType] = useState<VitalType>("bp");
  const [busy, setBusy] = useState(false);

  const byType = useMemo(() => {
    const m = new Map<VitalType, Vital[]>();
    for (const v of vitals) m.set(v.type, [...(m.get(v.type) ?? []), v]);
    return m;
  }, [vitals]);

  const fmt = (v: Vital) => (v.type === "bp" ? `${v.value}/${v.value2}` : `${v.value}`);

  async function add(form: HTMLFormElement) {
    onError(null);
    setBusy(true);
    const f = new FormData(form);
    try {
      const res = await fetch("/api/v1/me/vitals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type,
          value: f.get("value"),
          value2: f.get("value2"),
          context: f.get("context"),
          familyMemberId: f.get("familyMemberId") || null,
        }),
      }).catch(() => null);
      if (!res) {
        onError(t("engage.saveFailed"));
        return;
      }
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { message?: string } | null;
        onError(j?.message ?? t("engage.saveFailed"));
        return;
      }
      form.reset();
      await onChange();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    onError(null);
    const ok = await mutate(`/api/v1/me/vitals/${id}`, { method: "DELETE" });
    if (!ok) onError(t("engage.saveFailed"));
    await onChange();
  }

  const unit = VITALS.find((v) => v.type === type)!.unit;

  return (
    <div className="flex flex-col gap-4">
      <form
        className="uv-panel flex flex-wrap items-end gap-2 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void add(e.currentTarget);
        }}
      >
        <label className="flex flex-col gap-1 text-xs font-medium">
          {t("engage.vReading")}
          <select className="uv-input h-10 w-auto text-sm" value={type} onChange={(e) => setType(e.target.value as VitalType)}>
            {VITALS.map((v) => (
              <option key={v.type} value={v.type}>
                {t(`engage.v_${v.type}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          {type === "bp" ? t("engage.vSystolic") : `${t("engage.vValue")} (${unit})`}
          <input name="value" required inputMode="decimal" className="uv-input h-10 w-24 text-sm" placeholder={type === "bp" ? "120" : ""} />
        </label>
        {type === "bp" ? (
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("engage.vDiastolic")}
            <input name="value2" required inputMode="decimal" className="uv-input h-10 w-24 text-sm" placeholder="80" />
          </label>
        ) : null}
        {type === "sugar" ? (
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("engage.vWhen")}
            <select name="context" className="uv-input h-10 w-auto text-sm" defaultValue="fasting">
              <option value="fasting">{t("engage.vFasting")}</option>
              <option value="after_meal">{t("engage.vAfterMeal")}</option>
              <option value="random">{t("engage.vRandom")}</option>
            </select>
          </label>
        ) : null}
        {family.length > 1 ? (
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("engage.hFor")}
            <select name="familyMemberId" className="uv-input h-10 w-auto text-sm" defaultValue="">
              {family.map((f) => (
                <option key={f.id} value={f.self ? "" : f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button type="submit" disabled={busy} className="uv-btn-primary h-10">
          <Plus className="size-4" aria-hidden />
          {t("engage.vLog")}
        </button>
      </form>

      {vitals.length === 0 ? (
        <div className="uv-panel flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
          <HeartPulse className="size-6 text-brand" aria-hidden />
          {t("engage.vEmpty")}
        </div>
      ) : (
        <>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {VITALS.filter((v) => byType.has(v.type)).map((spec) => {
            const rows = byType.get(spec.type)!;
            const latest = rows[0];
            const series = [...rows].reverse().slice(-20).map((r) => r.value);
            return (
              <div key={spec.type} className="uv-panel flex flex-col gap-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Activity className="size-3.5 text-brand" aria-hidden />
                    {t(`engage.v_${spec.type}`)}
                  </span>
                  <span className="text-xs text-muted-foreground">{day(latest.takenAt)}</span>
                </div>
                <p className="text-2xl font-semibold tabular-nums">
                  {fmt(latest)} <span className="text-xs font-normal text-muted-foreground">{spec.unit}</span>
                </p>
                <Sparkline points={series} />
              </div>
            );
          })}
        </div>
        <h3 className="text-sm font-semibold">{t("engage.vHistory", { count: vitals.length })}</h3>
        <DataList
          listId="patient-vitals"
          label={t("engage.hTab_vitals")}
          columns={[
            { id: "date", header: t("engage.hDate") },
            { id: "type", header: t("engage.hKind") },
            { id: "value", header: t("engage.vReading") },
            { id: "when", header: t("engage.vWhen") },
            { id: "for", header: t("engage.hFor") },
            { id: "by", header: t("table.colAddedBy") },
            { id: "actions", header: t("table.colActions"), actions: true },
          ]}
          rows={vitals.map((r) => ({
            id: r.id,
            cells: {
              date: { v: day(r.takenAt), sort: r.takenAt },
              type: { v: t(`engage.v_${r.type}`) },
              value: { v: `${fmt(r)} ${VITALS.find((v) => v.type === r.type)?.unit ?? ""}`.trim(), sort: r.value },
              when: { v: r.context ? t(`engage.v_ctx_${r.context}` as MessageKey) : null },
              for: { v: family.find((f) => (r.familyMemberId ? f.id === r.familyMemberId : f.self))?.name },
              by: {
                v: r.recordedBy,
                node: r.recordedBy ? (
                  <span className="rounded-full bg-hue-sky-soft px-1.5 text-[11px] text-hue-sky">{r.recordedBy}</span>
                ) : undefined,
              },
              actions: {
                v: null,
                node: r.recordedBy ? null : (
                  <button
                    type="button"
                    onClick={() => void remove(r.id)}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:text-destructive"
                    aria-label={t("engage.delete")}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                ),
              },
            },
          }))}
        />
        </>
      )}
    </div>
  );
}
