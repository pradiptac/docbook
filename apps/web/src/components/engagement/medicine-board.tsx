"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Clock, Flame, Pause, Pill, Play, Plus, SkipForward, Trash2, Undo2 } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DataList } from "@/components/ui/data-list/data-list";
import { HUE_TILE, type Hue } from "@/lib/hues";
import {
  CopyMedicineList,
  REFILL_AT_OPTIONS,
  RefillPanel,
  StockBar,
  StockEditor,
  type RefillInfo,
} from "./medicine-refill";

type Reminder = {
  id: string;
  medicineName: string;
  dosage: string | null;
  instructions: string | null;
  times: string[];
  startDate: string;
  endDate: string | null;
  active: boolean;
  daysLeft: number | null;
  pillsLeft: number | null;
  refillAtPills: number;
  stockDaysLeft: number | null;
  stockLevel: "ok" | "low" | "out" | null;
  fromPrescription: boolean;
  refill: RefillInfo | null;
};
type Slot = {
  reminderId: string;
  medicineName: string;
  dosage: string | null;
  instructions: string | null;
  time: string;
  status: "taken" | "skipped" | "due" | "upcoming" | "missed";
};
type Dashboard = { reminders: Reminder[]; today: Slot[]; adherence7d: number | null; streakDays?: number };

const PRESETS: { key: "presetMorning" | "presetTwice" | "presetThrice" | "presetNight"; times: string[] }[] = [
  { key: "presetMorning", times: ["08:00"] },
  { key: "presetTwice", times: ["08:00", "20:00"] },
  { key: "presetThrice", times: ["08:00", "14:00", "20:00"] },
  { key: "presetNight", times: ["21:00"] },
];

function to12(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
}

/** Adherence ring (0–100). */
function Ring({ value }: { value: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 56 56" className="size-14 -rotate-90" aria-hidden>
      <circle cx="28" cy="28" r={r} fill="none" strokeWidth="6" className="stroke-muted" />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        className="stroke-brand transition-[stroke-dashoffset] duration-700"
        strokeDasharray={c}
        strokeDashoffset={c - (c * value) / 100}
      />
    </svg>
  );
}

async function fetchDashboard(): Promise<Dashboard | null> {
  try {
    const res = await fetch("/api/v1/me/medicines", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as Dashboard;
  } catch {
    return null;
  }
}

async function send(url: string, init: RequestInit): Promise<boolean> {
  try {
    const res = await fetch(url, init);
    return res.ok;
  } catch {
    return false;
  }
}

/** Icon tile colour: stock state when tracked, else teal. */
function stockHue(r: Reminder): Hue {
  return r.stockLevel === "out" ? "rose" : r.stockLevel === "low" ? "amber" : r.stockLevel === "ok" ? "mint" : "teal";
}

export function MedicineBoard() {
  const t = useT();
  const [data, setData] = useState<Dashboard | null>(null);
  const [adding, setAdding] = useState(false);
  const [times, setTimes] = useState<string[]>(["08:00", "20:00"]);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const load = useCallback(async () => {
    const next = await fetchDashboard();
    if (next) {
      setData(next);
      setLoadFailed(false);
    } else {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  function setSlotStatus(s: Slot, next: Slot["status"]) {
    setData((d) =>
      d
        ? {
            ...d,
            today: d.today.map((x) =>
              x.reminderId === s.reminderId && x.time === s.time ? { ...x, status: next } : x,
            ),
          }
        : d,
    );
  }

  async function dose(s: Slot, status: "taken" | "skipped" | "undo") {
    setActionError(null);
    setSlotStatus(s, status === "undo" ? "due" : status);
    const ok = await send("/api/v1/me/medicines/dose", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reminderId: s.reminderId, slot: s.time, status }),
    });
    if (!ok) {
      // Roll back the optimistic mark.
      setSlotStatus(s, s.status);
      setActionError(t("engage.saveFailed"));
      return;
    }
    await load();
  }

  async function add(form: HTMLFormElement) {
    setError(null);
    const f = new FormData(form);
    const res = await fetch("/api/v1/me/medicines", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        medicineName: f.get("name"),
        dosage: f.get("dosage"),
        days: f.get("days"),
        times,
        pillsLeft: f.get("pillsLeft") || null,
        refillAtPills: f.get("refillAtPills"),
      }),
    }).catch(() => null);
    if (!res) {
      setError(t("engage.saveFailed"));
      return;
    }
    if (!res.ok) {
      const j = (await res.json().catch(() => null)) as { message?: string } | null;
      setError(j?.message ?? t("engage.saveFailed"));
      return;
    }
    form.reset();
    setAdding(false);
    await load();
  }

  async function toggle(r: Reminder) {
    setActionError(null);
    const ok = await send(`/api/v1/me/medicines/${r.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: !r.active }),
    });
    if (!ok) setActionError(t("engage.saveFailed"));
    await load();
  }

  async function remove(r: Reminder) {
    const sure = await confirm({
      title: t("engage.mDeleteConfirm", { name: r.medicineName }),
      confirmLabel: t("engage.delete"),
      cancelLabel: t("common.cancel"),
      destructive: true,
    });
    if (!sure) return;
    setActionError(null);
    const ok = await send(`/api/v1/me/medicines/${r.id}`, { method: "DELETE" });
    if (!ok) setActionError(t("engage.saveFailed"));
    await load();
  }

  if (!data) {
    return loadFailed ? (
      <div className="uv-panel flex flex-col items-start gap-2 p-4 text-sm">
        <p className="text-muted-foreground">Couldn&apos;t load your medicines right now.</p>
        <button type="button" className="uv-btn-secondary h-9" onClick={() => void load()}>
          Try again
        </button>
      </div>
    ) : (
      <p className="text-sm text-muted-foreground">…</p>
    );
  }

  const done = data.today.filter((s) => s.status === "taken").length;

  return (
    <div className="flex flex-col gap-5">
      {confirmDialog}
      {actionError ? (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <section className="uv-panel flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">{t("engage.mToday")}</h2>
            {data.today.length ? (
              <span className="text-xs text-muted-foreground">
                {t("engage.mTakenOf", { done, total: data.today.length })}
              </span>
            ) : null}
          </div>
          {data.today.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("engage.mTodayEmpty")}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {data.today.map((s) => (
                <li
                  key={`${s.reminderId}-${s.time}`}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${
                    s.status === "taken"
                      ? "border-brand/30 bg-brand-soft/60"
                      : s.status === "due"
                        ? "border-brand/50"
                        : "border-border"
                  }`}
                >
                  <span className="flex w-16 shrink-0 flex-col text-xs font-medium tabular-nums text-muted-foreground">
                    {to12(s.time)}
                    {s.status === "missed" ? <span className="text-[10px] font-normal text-warning">{t("engage.mMissed")}</span> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-medium ${s.status === "taken" ? "line-through decoration-brand/60" : ""}`}>
                      {s.medicineName}
                    </span>
                    {s.dosage || s.instructions ? (
                      <span className="block truncate text-xs text-muted-foreground">
                        {[s.dosage, s.instructions].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </span>
                  {s.status === "taken" || s.status === "skipped" ? (
                    <button
                      type="button"
                      onClick={() => void dose(s, "undo")}
                      className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-muted"
                    >
                      {s.status === "taken" ? (
                        <Check className="size-3.5 text-brand" aria-hidden />
                      ) : (
                        <SkipForward className="size-3.5" aria-hidden />
                      )}
                      {s.status === "taken" ? t("engage.mTaken") : t("engage.mSkipped")}
                      <Undo2 className="size-3" aria-label={t("engage.mUndo")} />
                    </button>
                  ) : (
                    <span className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => void dose(s, "skipped")}
                        className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                        aria-label={t("engage.mSkip")}
                        title={t("engage.mSkip")}
                      >
                        <SkipForward className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => void dose(s, "taken")}
                        className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors ${
                          s.status === "upcoming"
                            ? "border-border text-foreground hover:border-brand/50"
                            : "border-brand text-brand hover:bg-brand hover:text-on-brand"
                        }`}
                      >
                        <Check className="size-3.5" aria-hidden />
                        {t("engage.mTake")}
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="uv-panel flex items-center gap-3 p-4 sm:w-56 sm:flex-col sm:justify-center sm:text-center">
          {data.adherence7d == null ? (
            <>
              <Pill className="size-8 text-brand" aria-hidden />
              <p className="text-xs text-muted-foreground">{t("engage.mAdherenceNone")}</p>
            </>
          ) : (
            <>
              <span className="relative grid place-items-center">
                <Ring value={data.adherence7d} />
                <span className="absolute text-sm font-semibold tabular-nums">{data.adherence7d}%</span>
              </span>
              <p className="text-xs text-muted-foreground">{t("engage.mAdherence")}</p>
              {data.streakDays ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-hue-peach-soft px-2.5 py-0.5 text-xs font-medium text-hue-peach">
                  <Flame className="size-3.5" aria-hidden />
                  {data.streakDays} day streak
                </span>
              ) : null}
            </>
          )}
        </section>
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{t("engage.mReminders")}</h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <CopyMedicineList reminders={data.reminders} />
            {!adding ? (
              <button type="button" className="uv-btn-secondary h-9" onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden />
                {t("engage.mAdd")}
              </button>
            ) : null}
          </div>
        </div>

        {adding ? (
          <form
            className="uv-panel db-pop-in grid gap-3 p-4 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              void add(e.currentTarget);
            }}
          >
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="font-medium">{t("engage.mName")}</span>
              <input name="name" required maxLength={120} className="uv-input h-10" placeholder="Paracetamol 650" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("engage.mDose")}</span>
              <input name="dosage" maxLength={60} className="uv-input h-10" placeholder={t("engage.mDosePlaceholder")} />
            </label>
            <div className="flex flex-col gap-1.5 text-sm sm:col-span-2">
              <span className="font-medium">{t("engage.mWhen")}</span>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => {
                  const on = p.times.join() === times.join();
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setTimes(p.times)}
                      className={`h-8 rounded-full border px-3 text-xs font-medium ${
                        on ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {t(`engage.${p.key}`)}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {times.map((tm, i) => (
                  <span key={i} className="inline-flex items-center gap-1">
                    <Clock className="size-3.5 text-muted-foreground" aria-hidden />
                    <input
                      type="time"
                      aria-label={`${t("engage.mWhen")} ${i + 1}`}
                      value={tm}
                      onChange={(e) => setTimes((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                      className="uv-input h-8 w-[6.5rem] px-2 text-xs"
                    />
                    {times.length > 1 ? (
                      <button
                        type="button"
                        className="rounded p-0.5 text-muted-foreground hover:text-destructive"
                        onClick={() => setTimes((prev) => prev.filter((_, j) => j !== i))}
                        aria-label={t("engage.delete")}
                      >
                        <Trash2 className="size-3" aria-hidden />
                      </button>
                    ) : null}
                  </span>
                ))}
                {times.length < 6 ? (
                  <button
                    type="button"
                    className="h-8 rounded-full px-2 text-xs font-medium text-brand"
                    onClick={() => setTimes((prev) => [...prev, "12:00"])}
                  >
                    + {t("engage.mAddTime")}
                  </button>
                ) : null}
              </div>
            </div>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{t("engage.mDays")}</span>
              <input name="days" type="number" min={1} max={365} className="uv-input h-10" placeholder={t("engage.mDaysPlaceholder")} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Tablets/doses left</span>
              <input name="pillsLeft" type="number" min={0} max={9999} className="uv-input h-10" placeholder="Optional, e.g. 30" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Remind me to reorder at</span>
              <select name="refillAtPills" defaultValue="5" className="uv-input h-10">
                {REFILL_AT_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n} left
                  </option>
                ))}
              </select>
            </label>
            {error ? (
              <p role="alert" className="text-sm text-destructive sm:col-span-3">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2 sm:col-span-3">
              <button type="submit" className="uv-btn-primary h-10">
                {t("engage.mSave")}
              </button>
              <button type="button" className="uv-btn-ghost h-10" onClick={() => setAdding(false)}>
                {t("common.cancel")}
              </button>
            </div>
          </form>
        ) : null}

        {data.reminders.length === 0 ? (
          <div className="uv-panel p-5 text-center text-sm text-muted-foreground">{t("engage.mEmpty")}</div>
        ) : (
          <DataList
            listId="patient-medicine-reminders"
            label={t("engage.mReminders")}
            cardsClassName="grid gap-2 sm:grid-cols-2"
            columns={[
              { id: "name", header: t("engage.mName") },
              { id: "dose", header: t("engage.mDose") },
              { id: "times", header: t("engage.mWhen") },
              { id: "status", header: t("table.colStatus") },
              { id: "stock", header: t("table.colDosesLeft"), align: "right" },
              { id: "actions", header: t("table.colActions"), actions: true },
            ]}
            rows={data.reminders.map((r) => {
              const state = !r.active
                ? t("engage.mPaused")
                : r.daysLeft == null
                  ? t("engage.mOngoing")
                  : r.daysLeft <= 0
                    ? t("engage.mEnded")
                    : t("engage.mDaysLeft", { count: r.daysLeft });
              const buttons = (
                <>
                  <button
                    type="button"
                    onClick={() => void toggle(r)}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                    aria-label={r.active ? t("engage.mPause") : t("engage.mResume")}
                    title={r.active ? t("engage.mPause") : t("engage.mResume")}
                  >
                    {r.active ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(r)}
                    className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label={t("engage.delete")}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </>
              );
              return {
                id: r.id,
                cells: {
                  name: { v: r.medicineName, node: <span className="font-medium">{r.medicineName}</span> },
                  dose: { v: r.dosage },
                  times: { v: r.times.map(to12).join(", "), sort: r.times.join() },
                  status: { v: state },
                  stock: { v: r.pillsLeft },
                  actions: {
                    v: null,
                    node: (
                      <div className="flex items-center gap-1">
                        <StockEditor r={r} onSaved={() => void load()} />
                        {buttons}
                      </div>
                    ),
                  },
                },
                card: (
              <div className={`uv-panel flex items-start gap-3 p-3 ${r.active ? "" : "opacity-60"}`}>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${HUE_TILE[stockHue(r)]}`}>
                  <Pill className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.medicineName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[r.dosage, r.times.map(to12).join(", ")].filter(Boolean).join(" · ")}
                  </p>
                  <p className="text-xs text-muted-foreground">{state}</p>
                  <StockBar r={r} />
                  <StockEditor r={r} onSaved={() => void load()} />
                  <RefillPanel r={r} onChanged={() => void load()} />
                </div>
                {buttons}
              </div>
                ),
              };
            })}
          />
        )}
      </section>
    </div>
  );
}
