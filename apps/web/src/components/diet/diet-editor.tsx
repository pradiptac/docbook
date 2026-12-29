"use client";

import { useMemo, useState } from "react";
import {
  Ban,
  CalendarRange,
  CheckCheck,
  Droplets,
  MessageSquareText,
  Plus,
  Salad,
  Scale,
  Send,
  Square,
  ThumbsUp,
  Trash2,
  TrendingDown,
  TrendingUp,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type {
  DietLibraryView,
  DietMeal,
  DietPlanDoctorView,
  FoodType,
  MealSlot,
} from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/ui/ask";

type Draft = {
  templateKey: string;
  title: string;
  titleHi: string | null;
  foodType: FoodType;
  startsOn: string;
  weeks: number;
  waterGlasses: number;
  meals: DietMeal[];
  avoid: string[];
  enjoy: string[];
  note: string;
  noteHi: string;
};

function todayKey() {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

/** The template's meals for a food type (egg plans only take egg dishes). */
function mealsFor(
  lib: DietLibraryView,
  key: string,
  foodType: FoodType,
): DietMeal[] {
  const t = lib.templates.find((x) => x.key === key);
  if (!t) return [];
  return t.meals.map((m, i) => {
    const nv =
      !!m.nonveg &&
      (foodType === "nonveg" ||
        (foodType === "egg" && /\begg/i.test(m.nonveg)));
    return {
      id: `${m.slot}-${i + 1}`,
      slot: m.slot,
      time: m.time ?? lib.slots.find((s) => s.key === m.slot)!.time,
      text: nv ? m.nonveg! : m.veg,
      textHi: (nv ? m.nonvegHi : m.vegHi) ?? null,
    };
  });
}

function fromTemplate(lib: DietLibraryView, key: string, prev?: Draft): Draft {
  const t = lib.templates.find((x) => x.key === key);
  const foodType = prev?.foodType ?? "veg";
  const startsOn = prev?.startsOn ?? todayKey();
  if (!t)
    return {
      templateKey: "custom",
      title: "",
      titleHi: null,
      foodType,
      startsOn,
      weeks: 4,
      waterGlasses: 8,
      meals: [
        {
          id: "breakfast-1",
          slot: "breakfast",
          time: "08:00",
          text: "",
          textHi: null,
        },
        { id: "lunch-2", slot: "lunch", time: "13:30", text: "", textHi: null },
        {
          id: "dinner-3",
          slot: "dinner",
          time: "20:00",
          text: "",
          textHi: null,
        },
      ],
      avoid: [],
      enjoy: [],
      note: "",
      noteHi: "",
    };
  return {
    templateKey: t.key,
    title: t.title,
    titleHi: t.titleHi,
    foodType,
    startsOn,
    weeks: t.weeks,
    waterGlasses: t.waterGlasses,
    meals: mealsFor(lib, t.key, foodType),
    avoid: t.avoid,
    enjoy: t.enjoy,
    note: t.note,
    noteHi: t.noteHi,
  };
}

function fromPlan(p: DietPlanDoctorView): Draft {
  return {
    templateKey: p.templateKey,
    title: p.title,
    titleHi: p.titleHi,
    foodType: p.foodType,
    startsOn: p.startsOn,
    weeks: p.weeks,
    waterGlasses: p.waterGlasses,
    meals: p.meals,
    avoid: p.avoid,
    enjoy: p.enjoy,
    note: p.note ?? "",
    noteHi: p.noteHi ?? "",
  };
}

const sameTexts = (a: DietMeal[], b: DietMeal[]) =>
  a.length === b.length && a.every((m, i) => m.text === b[i]?.text);

function TipChips({
  tips,
  picked,
  hue,
  onToggle,
}: {
  tips: DietLibraryView["tips"];
  picked: string[];
  hue: Hue;
  onToggle: (key: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tips.map((t) => {
        const on = picked.includes(t.key);
        return (
          <button
            key={t.key}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(t.key)}
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
              on
                ? HUE_TILE[hue] + " ring-1 ring-current"
                : "bg-muted text-muted-foreground hover:bg-muted/70",
            )}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** Plan L2: set or edit a diet plan. */
export function DietEditor({
  library,
  appointmentId,
  plan,
  onSaved,
  onClose,
}: {
  library: DietLibraryView;
  appointmentId?: string;
  plan?: DietPlanDoctorView;
  onSaved: (p: DietPlanDoctorView) => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<Draft>(() =>
    plan
      ? fromPlan(plan)
      : fromTemplate(library, library.templates[0]?.key ?? "custom"),
  );
  const [hindi, setHindi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sent = !!plan?.sentAt;
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const setMeal = (i: number, patch: Partial<DietMeal>) =>
    setD((x) => ({
      ...x,
      meals: x.meals.map((m, j) => (j === i ? { ...m, ...patch } : m)),
    }));
  const avoidTips = useMemo(
    () => library.tips.filter((t) => t.kind === "avoid"),
    [library.tips],
  );
  const enjoyTips = useMemo(
    () => library.tips.filter((t) => t.kind === "enjoy"),
    [library.tips],
  );
  const toggle = (list: "avoid" | "enjoy", key: string) =>
    setD((x) => ({
      ...x,
      [list]: x[list].includes(key)
        ? x[list].filter((k) => k !== key)
        : [...x[list], key],
    }));

  function changeFoodType(foodType: FoodType) {
    setD((x) => {
      // Swap the template's dishes only while the meals are still the template's own.
      const swap =
        x.templateKey !== "custom" &&
        sameTexts(x.meals, mealsFor(library, x.templateKey, x.foodType));
      return {
        ...x,
        foodType,
        meals: swap ? mealsFor(library, x.templateKey, foodType) : x.meals,
      };
    });
  }

  function addMeal() {
    const used = new Set(d.meals.map((m) => m.slot));
    const slot =
      library.slots.find((s) => !used.has(s.key)) ?? library.slots[3]!;
    setD((x) => ({
      ...x,
      meals: [
        ...x.meals,
        {
          id: `${slot.key}-${Date.now().toString(36)}`,
          slot: slot.key,
          time: slot.time,
          text: "",
          textHi: null,
        },
      ],
    }));
  }

  async function save(send: boolean) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(
        plan ? `/api/v1/doctors/me/diet/${plan.id}` : "/api/v1/doctors/me/diet",
        {
          method: plan ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ appointmentId, ...d, send }),
        },
      );
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.message ?? "Could not save the plan.");
      onSaved(j.plan);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the plan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-background p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {!plan ? (
          <label className="flex flex-col gap-1 text-xs font-medium">
            Start from
            <select
              className="uv-input h-10"
              value={d.templateKey}
              onChange={(e) => setD(fromTemplate(library, e.target.value, d))}
            >
              {library.templates.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.title}
                </option>
              ))}
              <option value="custom">Blank plan</option>
            </select>
          </label>
        ) : null}
        <label className="flex flex-col gap-1 text-xs font-medium">
          Food
          <select
            className="uv-input h-10"
            value={d.foodType}
            onChange={(e) => changeFoodType(e.target.value as FoodType)}
          >
            {library.foodTypes.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-4">
          Plan name
          <input
            className="uv-input h-10"
            value={d.title}
            maxLength={120}
            placeholder="For example, Diabetes-friendly meals"
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
          Starts on
          <DateField
            value={d.startsOn}
            min={todayKey()}
            onChange={(v) => set({ startsOn: v })}
            aria-label="Starts on"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Weeks
          <input
            type="number"
            className="uv-input h-10 tabular-nums"
            min={1}
            max={26}
            value={d.weeks}
            onChange={(e) => set({ weeks: Number(e.target.value) })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Water a day
          <select
            className="uv-input h-10"
            value={d.waterGlasses}
            onChange={(e) => set({ waterGlasses: Number(e.target.value) })}
          >
            {Array.from({ length: 13 }, (_, i) => i + 4).map((n) => (
              <option key={n} value={n}>
                {n} glasses
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium">Meals</p>
        {d.meals.map((m, i) => (
          <div
            key={m.id}
            className="flex flex-col gap-2 rounded-xl bg-muted/40 p-3"
          >
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-0.5 text-[11px] font-medium text-muted-foreground">
                Meal
                <select
                  className="uv-input h-8 text-xs text-foreground"
                  value={m.slot}
                  onChange={(e) => {
                    const s = library.slots.find(
                      (x) => x.key === e.target.value,
                    )!;
                    setMeal(i, { slot: s.key as MealSlot, time: s.time });
                  }}
                >
                  {library.slots.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-0.5 text-[11px] font-medium text-muted-foreground">
                Time
                <input
                  type="time"
                  className="uv-input h-8 w-28 text-xs tabular-nums text-foreground"
                  value={m.time}
                  onChange={(e) => setMeal(i, { time: e.target.value })}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setD((x) => ({
                    ...x,
                    meals: x.meals.filter((_, j) => j !== i),
                  }))
                }
                className="ms-auto grid size-8 shrink-0 place-items-center rounded-lg bg-hue-rose-soft text-hue-rose transition-colors hover:bg-hue-rose hover:text-white"
                aria-label={`Remove ${library.slots.find((s) => s.key === m.slot)?.label ?? "meal"}`}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
            <textarea
              className="uv-input min-h-14 py-2 text-sm"
              aria-label={`What to eat: ${library.slots.find((s) => s.key === m.slot)?.label ?? "meal"}`}
              placeholder="What to eat, for example 2 roti, dal, sabzi and curd"
              maxLength={300}
              value={m.text}
              onChange={(e) => setMeal(i, { text: e.target.value })}
            />
          </div>
        ))}
        {d.meals.length < 8 ? (
          <button
            type="button"
            onClick={addMeal}
            className="uv-btn-secondary inline-flex h-8 w-fit items-center gap-1.5 text-xs"
          >
            <Plus className="size-3.5" aria-hidden />
            Add a meal
          </button>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-1.5 text-xs font-medium">
          <Ban className="size-3.5 text-hue-rose" aria-hidden />
          Keep away from
        </p>
        <TipChips
          tips={avoidTips}
          picked={d.avoid}
          hue="rose"
          onToggle={(k) => toggle("avoid", k)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <p className="flex items-center gap-1.5 text-xs font-medium">
          <ThumbsUp className="size-3.5 text-hue-mint" aria-hidden />
          Have more of
        </p>
        <TipChips
          tips={enjoyTips}
          picked={d.enjoy}
          hue="mint"
          onToggle={(k) => toggle("enjoy", k)}
        />
      </div>

      <label className="flex flex-col gap-1 text-xs font-medium">
        Advice for the patient
        <textarea
          className="uv-input min-h-20 py-2 text-sm"
          maxLength={1000}
          value={d.note}
          placeholder="For example, eat at the same times each day"
          onChange={(e) => set({ note: e.target.value })}
        />
      </label>
      <button
        type="button"
        onClick={() => setHindi((h) => !h)}
        className="w-fit text-xs font-medium text-primary underline-offset-2 hover:underline"
      >
        {hindi ? "Hide Hindi version" : "Hindi version of the name and advice"}
      </button>
      {hindi ? (
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Plan name in Hindi
            <input
              className="uv-input h-10"
              lang="hi"
              value={d.titleHi ?? ""}
              onChange={(e) => set({ titleHi: e.target.value || null })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Advice in Hindi
            <textarea
              className="uv-input min-h-20 py-2 text-sm"
              lang="hi"
              value={d.noteHi}
              onChange={(e) => set({ noteHi: e.target.value })}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Template meals and food lists come with Hindi. A meal you rewrite
            shows in English to Hindi readers, and changed English advice leaves
            out the old Hindi advice.
          </p>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => save(true)}
          disabled={busy}
          className="uv-btn-primary inline-flex h-10 items-center gap-1.5 text-sm"
        >
          {sent ? (
            <CheckCheck className="size-4" aria-hidden />
          ) : (
            <Send className="size-4" aria-hidden />
          )}
          {sent ? "Save and update patient" : "Send to patient"}
        </button>
        {!sent ? (
          <button
            type="button"
            onClick={() => save(false)}
            disabled={busy}
            className="uv-btn-secondary inline-flex h-10 items-center gap-1.5 text-sm"
          >
            Save draft
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="uv-btn-secondary inline-flex h-10 items-center gap-1.5 text-sm"
        >
          <X className="size-4" aria-hidden />
          Close
        </button>
      </div>
    </div>
  );
}

export function statusOf(p: DietPlanDoctorView): [string, Hue] {
  if (p.status === "done") return ["Completed", "mint"];
  if (p.status === "stopped") return ["Stopped", "rose"];
  if (!p.sentAt) return ["Draft", "amber"];
  if (p.finished) return ["Finished, not closed", "lavender"];
  return ["Active", "teal"];
}

const chip = "rounded-full px-2 py-0.5 font-medium tabular-nums";

/** One diet plan as a row: dates, how well it is followed, water, weight and actions. */
export function DietPlanRow({
  p,
  showPatient,
  onEdit,
  onStatus,
}: {
  p: DietPlanDoctorView;
  showPatient?: boolean;
  onEdit?: () => void;
  onStatus?: (s: "done" | "stopped") => void;
}) {
  const [label, hue] = statusOf(p);
  const open = p.status === "active";
  const pr = p.progress;
  const wDiff =
    pr.firstWeight != null && pr.lastWeight != null && pr.weights.length > 1
      ? Math.round((pr.lastWeight - pr.firstWeight) * 10) / 10
      : null;
  return (
    <div
      id={p.id}
      className="flex scroll-mt-24 flex-col gap-2 rounded-xl bg-muted/40 p-3"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            HUE_TILE.peach,
          )}
        >
          <Salad className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">{p.title}</p>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                HUE_TILE[hue],
              )}
            >
              {label}
            </span>
          </div>
          {showPatient ? (
            <p className="text-xs text-muted-foreground">
              {p.forName
                ? `${p.forName} (account of ${p.patientName})`
                : p.patientName}
            </p>
          ) : null}
          <p className="flex flex-wrap items-center gap-1 text-xs tabular-nums text-muted-foreground">
            <CalendarRange className="size-3" aria-hidden />
            {p.startsLabel} to {p.endsLabel} · {p.foodTypeLabel} ·{" "}
            {p.meals.length} meal{p.meals.length === 1 ? "" : "s"} ·{" "}
            {p.waterGlasses} glasses of water
          </p>
        </div>
      </div>

      {p.sentAt && pr.elapsed > 0 ? (
        <div className="ms-13 flex flex-wrap items-center gap-1.5 text-xs">
          <span className={cn(chip, HUE_TILE.sky)}>
            Logged {pr.logged} of {pr.elapsed} days
          </span>
          {pr.mealsPct != null ? (
            <span
              className={cn(
                chip,
                "inline-flex items-center gap-1",
                HUE_TILE.teal,
              )}
            >
              <UtensilsCrossed className="size-3" aria-hidden />
              Meals {pr.mealsPct}%
            </span>
          ) : null}
          {pr.avgWater != null ? (
            <span
              className={cn(
                chip,
                "inline-flex items-center gap-1",
                HUE_TILE.sky,
              )}
            >
              <Droplets className="size-3" aria-hidden />
              Water {pr.avgWater} of {p.waterGlasses}
            </span>
          ) : null}
          {pr.avoidedDays || pr.slipDays ? (
            <span className={cn(chip, HUE_TILE.lavender)}>
              Kept off foods to avoid {pr.avoidedDays} of{" "}
              {pr.avoidedDays + pr.slipDays} days
            </span>
          ) : null}
          {pr.balancedDays ? (
            <span className={cn(chip, HUE_TILE.mint)}>
              Balanced plate {pr.balancedDays} day
              {pr.balancedDays === 1 ? "" : "s"}
            </span>
          ) : null}
          {pr.lastWeight != null ? (
            <span
              className={cn(
                chip,
                "inline-flex items-center gap-1",
                HUE_TILE[wDiff != null && wDiff < 0 ? "mint" : "peach"],
              )}
            >
              <Scale className="size-3" aria-hidden />
              {wDiff != null && wDiff < 0 ? (
                <TrendingDown className="size-3" aria-hidden />
              ) : null}
              {wDiff != null && wDiff > 0 ? (
                <TrendingUp className="size-3" aria-hidden />
              ) : null}
              {wDiff != null
                ? `${pr.firstWeight} → ${pr.lastWeight} kg`
                : `${pr.lastWeight} kg`}
            </span>
          ) : null}
        </div>
      ) : null}

      {p.quiet && open ? (
        <p
          className="ms-13 rounded-lg bg-hue-amber-soft p-2 text-xs text-hue-amber"
          role="status"
        >
          Nothing logged for 3 days
          {p.lastLogLabel ? ` (last on ${p.lastLogLabel})` : ""}. A short
          message may help.
        </p>
      ) : null}
      {p.lastNote ? (
        <p className="ms-13 flex items-start gap-1.5 text-xs text-muted-foreground">
          <MessageSquareText className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            {p.lastNote.dayLabel}: &ldquo;{p.lastNote.text}&rdquo;
          </span>
        </p>
      ) : null}

      {open && (onEdit || onStatus) ? (
        <div className="ms-13 flex flex-wrap gap-2">
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="uv-btn-secondary inline-flex h-8 items-center text-xs"
            >
              Edit
            </button>
          ) : null}
          {onStatus && p.sentAt ? (
            <button
              type="button"
              onClick={() => onStatus("done")}
              className="uv-btn-secondary inline-flex h-8 items-center gap-1 text-xs text-hue-mint"
            >
              <CheckCheck className="size-3.5" aria-hidden />
              Mark complete
            </button>
          ) : null}
          {onStatus ? (
            <button
              type="button"
              onClick={() => onStatus("stopped")}
              className="uv-btn-secondary inline-flex h-8 items-center gap-1 text-xs text-hue-rose"
            >
              <Square className="size-3.5" aria-hidden />
              Stop plan
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function useDietStatus(
  replace: (p: DietPlanDoctorView) => void,
  setError: (e: string | null) => void,
) {
  return useMemo(
    () => async (p: DietPlanDoctorView, status: "done" | "stopped") => {
      if (
        status === "stopped" &&
        !(await askConfirm(
          p.sentAt
            ? `Stop ${p.title}? The patient will be told.`
            : `Stop ${p.title}?`,
          { confirmLabel: "Stop" },
        ))
      )
        return;
      const r = await fetch(`/api/v1/doctors/me/diet/${p.id}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const j = await r.json().catch(() => null);
      if (r.ok && j?.plan) replace(j.plan);
      else setError(j?.message ?? "Could not change the plan.");
    },
    [replace, setError],
  );
}
