"use client";

import { useMemo, useState } from "react";
import {
  BellRing,
  Briefcase,
  CalendarClock,
  CheckCheck,
  ClipboardList,
  Eye,
  FileText,
  GlassWater,
  HeartPulse,
  ListChecks,
  MapPin,
  Pill,
  Plus,
  Send,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type {
  ProcedurePlanDoctorView,
  ProcedureStep,
  ProcedureStepKind,
  ProcedureTemplate,
  RecoveryNote,
  ReviewKind,
} from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/ui/ask";

export const STEP_KIND: Record<
  ProcedureStepKind,
  { label: string; icon: typeof Pill; hue: Hue }
> = {
  food: { label: "Food", icon: UtensilsCrossed, hue: "peach" },
  drink: { label: "Drinks", icon: GlassWater, hue: "sky" },
  medicine: { label: "Medicines", icon: Pill, hue: "lavender" },
  bring: { label: "What to bring", icon: Briefcase, hue: "teal" },
  companion: { label: "Who comes along", icon: Users, hue: "mint" },
  other: { label: "Other", icon: ListChecks, hue: "amber" },
};

const KINDS = Object.keys(STEP_KIND) as ProcedureStepKind[];

/** IST wall date and time for an ISO instant. */
function istParts(iso: string) {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
}

function tomorrowKey() {
  return istParts(new Date(Date.now() + 86_400_000).toISOString()).date;
}

type Draft = {
  templateKey: string;
  title: string;
  titleHi: string;
  date: string;
  time: string;
  place: string;
  costMin: string;
  costMax: string;
  steps: ProcedureStep[];
  infoEn: string;
  infoHi: string;
  recoveryDays: string;
  reviewAfterDays: string;
  reviewKind: ReviewKind;
  expect: RecoveryNote[];
};

const REVIEW_KINDS: { key: ReviewKind; label: string }[] = [
  { key: "review", label: "Review visit" },
  { key: "stitches", label: "Stitch removal" },
  { key: "dressing", label: "Dressing change" },
  { key: "results", label: "Results visit" },
];

function fromTemplate(t: ProcedureTemplate | undefined, keep?: Draft): Draft {
  return {
    templateKey: t?.key ?? "custom",
    title: t && t.key !== "custom" ? t.title : "",
    titleHi: t && t.key !== "custom" ? t.titleHi : "",
    date: keep?.date ?? tomorrowKey(),
    time: keep?.time ?? "09:00",
    place: keep?.place ?? "",
    costMin: keep?.costMin ?? "",
    costMax: keep?.costMax ?? "",
    steps: (t?.steps ?? []).map((s) => ({ ...s })),
    infoEn: t?.infoEn ?? "",
    infoHi: t?.infoHi ?? "",
    recoveryDays: String(t?.recoveryDays ?? 0),
    reviewAfterDays: t?.reviewAfterDays ? String(t.reviewAfterDays) : "",
    reviewKind: t?.reviewKind ?? "review",
    expect: (t?.expect ?? []).map((e) => ({ ...e })),
  };
}

function fromPlan(p: ProcedurePlanDoctorView): Draft {
  const { date, time } = istParts(p.scheduledAt);
  return {
    templateKey: p.templateKey,
    title: p.title,
    titleHi: p.titleHi ?? "",
    date,
    time,
    place: p.place ?? "",
    costMin: p.costMin?.toString() ?? "",
    costMax: p.costMax?.toString() ?? "",
    steps: p.steps.map((s) => ({ ...s })),
    infoEn: p.infoEn,
    infoHi: p.infoHi ?? "",
    recoveryDays: String(p.recoveryDays),
    reviewAfterDays: p.reviewAfterDays ? String(p.reviewAfterDays) : "",
    reviewKind: (p.reviewKind as ReviewKind | null) ?? "review",
    expect: p.expect.map((e) => ({ ...e })),
  };
}

/** Plan J1: plan or edit a procedure. Starts from the library; the doctor checks every word before sending. */
export function ProcedureEditor({
  templates,
  appointmentId,
  plan,
  onSaved,
  onClose,
}: {
  templates: ProcedureTemplate[];
  appointmentId?: string;
  plan?: ProcedurePlanDoctorView;
  onSaved: (p: ProcedurePlanDoctorView) => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<Draft>(() =>
    plan ? fromPlan(plan) : fromTemplate(templates[0]),
  );
  const [hindi, setHindi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sent = !!plan?.sentAt;
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const setExpect = (i: number, patch: Partial<RecoveryNote>) =>
    setD((x) => ({
      ...x,
      expect: x.expect.map((e, j) => (j === i ? { ...e, ...patch } : e)),
    }));
  const setStep = (i: number, patch: Partial<ProcedureStep>) =>
    setD((x) => ({
      ...x,
      steps: x.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)),
    }));

  async function save(send: boolean) {
    setBusy(true);
    setError(null);
    try {
      const body = {
        appointmentId,
        templateKey: d.templateKey,
        title: d.title,
        titleHi: d.titleHi,
        scheduledAt: `${d.date}T${d.time || "09:00"}:00+05:30`,
        place: d.place,
        costMin: d.costMin,
        costMax: d.costMax,
        steps: d.steps,
        infoEn: d.infoEn,
        infoHi: d.infoHi,
        recoveryDays: d.recoveryDays || 0,
        reviewAfterDays: d.reviewAfterDays || null,
        reviewKind: d.reviewKind,
        expect: d.expect,
        send,
      };
      const r = await fetch(
        plan
          ? `/api/v1/doctors/me/procedures/${plan.id}`
          : "/api/v1/doctors/me/procedures",
        {
          method: plan ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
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
      {!plan ? (
        <label className="flex flex-col gap-1 text-xs font-medium">
          Start from
          <select
            className="uv-input h-10"
            value={d.templateKey}
            onChange={(e) =>
              setD(
                fromTemplate(
                  templates.find((t) => t.key === e.target.value),
                  d,
                ),
              )
            }
          >
            {templates.map((t) => (
              <option key={t.key} value={t.key}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
          Procedure name
          <input
            className="uv-input h-10"
            value={d.title}
            maxLength={120}
            placeholder="For example, Excision of sebaceous cyst"
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Date
          <DateField
            value={d.date}
            onChange={(date) => set({ date })}
            aria-label="Procedure date"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Time
          <input
            type="time"
            className="uv-input h-10"
            value={d.time}
            onChange={(e) => set({ time: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
          Place
          <input
            className="uv-input h-10"
            value={d.place}
            maxLength={160}
            placeholder="Clinic, hospital or day-care centre and floor"
            onChange={(e) => set({ place: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Estimated cost from (₹)
          <input
            inputMode="numeric"
            className="uv-input h-10 tabular-nums"
            value={d.costMin}
            onChange={(e) =>
              set({ costMin: e.target.value.replace(/\D/g, "") })
            }
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          to (₹)
          <input
            inputMode="numeric"
            className="uv-input h-10 tabular-nums"
            value={d.costMax}
            onChange={(e) =>
              set({ costMax: e.target.value.replace(/\D/g, "") })
            }
          />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="size-4 text-hue-teal" aria-hidden />
          <h3 className="text-sm font-semibold">Getting ready</h3>
          <label className="ms-auto flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={hindi}
              onChange={(e) => setHindi(e.target.checked)}
            />
            Show Hindi text
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          &ldquo;Hours before&rdquo; sets when a step applies; 0 means on the
          day. Timed steps can send the patient a reminder an hour ahead
          (night-time ones go at 9 pm the evening before).
        </p>
        <ol className="flex flex-col gap-2">
          {d.steps.map((s, i) => {
            const k = STEP_KIND[s.kind] ?? STEP_KIND.other;
            const Icon = k.icon;
            return (
              <li
                key={`${s.id}-${i}`}
                className="flex flex-col gap-2 rounded-xl bg-muted/40 p-3"
              >
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-lg",
                      HUE_TILE[k.hue],
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <textarea
                    className="uv-input field-sizing-content min-h-10 flex-1 resize-none py-2 text-sm"
                    rows={2}
                    value={s.text}
                    maxLength={300}
                    aria-label={`Step ${i + 1}`}
                    onChange={(e) => setStep(i, { text: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      set({ steps: d.steps.filter((_, j) => j !== i) })
                    }
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-hue-rose-soft hover:text-hue-rose"
                    aria-label={`Remove step ${i + 1}`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
                {hindi ? (
                  <textarea
                    className="uv-input field-sizing-content ms-11 min-h-10 resize-none py-2 text-sm"
                    rows={2}
                    lang="hi"
                    value={s.textHi ?? ""}
                    placeholder="Hindi (optional; English is shown if empty)"
                    aria-label={`Step ${i + 1} in Hindi`}
                    onChange={(e) => setStep(i, { textHi: e.target.value })}
                  />
                ) : null}
                <div className="ms-11 flex flex-wrap items-center gap-3 text-xs">
                  <select
                    className="uv-input h-8 text-xs"
                    value={s.kind}
                    aria-label={`Step ${i + 1} type`}
                    onChange={(e) =>
                      setStep(i, { kind: e.target.value as ProcedureStepKind })
                    }
                  >
                    {KINDS.map((kk) => (
                      <option key={kk} value={kk}>
                        {STEP_KIND[kk].label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={72}
                      className="uv-input h-8 w-16 text-xs tabular-nums"
                      value={s.hoursBefore}
                      onChange={(e) =>
                        setStep(i, {
                          hoursBefore: Math.max(
                            0,
                            Math.min(72, Number(e.target.value) || 0),
                          ),
                        })
                      }
                    />
                    hours before
                  </label>
                  <label
                    className={cn(
                      "flex items-center gap-1.5",
                      s.hoursBefore === 0 && "opacity-50",
                    )}
                  >
                    <input
                      type="checkbox"
                      disabled={s.hoursBefore === 0}
                      checked={s.hoursBefore > 0 && s.remind}
                      onChange={(e) => setStep(i, { remind: e.target.checked })}
                    />
                    <BellRing className="size-3.5" aria-hidden />
                    Remind
                  </label>
                </div>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() =>
            set({
              steps: [
                ...d.steps,
                {
                  id: `n${Date.now().toString(36)}`,
                  kind: "other",
                  text: "",
                  textHi: null,
                  hoursBefore: 0,
                  remind: false,
                },
              ],
            })
          }
          disabled={d.steps.length >= 20}
          className="uv-btn-secondary inline-flex h-9 w-fit items-center gap-1.5 text-xs"
        >
          <Plus className="size-3.5" aria-hidden />
          Add a step
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <HeartPulse className="size-4 text-hue-rose" aria-hidden />
          <h3 className="text-sm font-semibold">Recovery at home</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          The patient answers a short check-in each day (pain, fever, bleeding,
          swelling, optional photo). Fever, heavy bleeding, worsening swelling,
          severe or rising pain tell them to call the clinic and alert you.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Daily check-ins for (days)
            <input
              type="number"
              min={0}
              max={30}
              className="uv-input h-10 tabular-nums"
              value={d.recoveryDays}
              onChange={(e) =>
                set({ recoveryDays: e.target.value.replace(/\D/g, "") })
              }
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Follow-up after (days)
            <input
              type="number"
              min={0}
              max={90}
              placeholder="None"
              className="uv-input h-10 tabular-nums"
              value={d.reviewAfterDays}
              onChange={(e) =>
                set({ reviewAfterDays: e.target.value.replace(/\D/g, "") })
              }
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Follow-up for
            <select
              className="uv-input h-10"
              value={d.reviewKind}
              disabled={!d.reviewAfterDays || d.reviewAfterDays === "0"}
              onChange={(e) =>
                set({ reviewKind: e.target.value as ReviewKind })
              }
            >
              {REVIEW_KINDS.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-xs font-medium">What is normal, day by day</p>
        <ol className="flex flex-col gap-2">
          {d.expect.map((e, i) => (
            <li
              key={`${e.id}-${i}`}
              className="flex flex-col gap-2 rounded-xl bg-muted/40 p-3"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                Day
                <input
                  type="number"
                  min={0}
                  max={90}
                  className="uv-input h-8 w-16 text-xs tabular-nums"
                  value={e.fromDay}
                  aria-label={`Note ${i + 1} from day`}
                  onChange={(ev) =>
                    setExpect(i, {
                      fromDay: Math.max(
                        0,
                        Math.min(90, Number(ev.target.value) || 0),
                      ),
                    })
                  }
                />
                to
                <input
                  type="number"
                  min={0}
                  max={90}
                  className="uv-input h-8 w-16 text-xs tabular-nums"
                  value={e.toDay}
                  aria-label={`Note ${i + 1} to day`}
                  onChange={(ev) =>
                    setExpect(i, {
                      toDay: Math.max(
                        0,
                        Math.min(90, Number(ev.target.value) || 0),
                      ),
                    })
                  }
                />
                <span className="text-muted-foreground">
                  (day 0 is the day of the procedure)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    set({ expect: d.expect.filter((_, j) => j !== i) })
                  }
                  className="ms-auto grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-hue-rose-soft hover:text-hue-rose"
                  aria-label={`Remove note ${i + 1}`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              <textarea
                className="uv-input field-sizing-content min-h-10 resize-none py-2 text-sm"
                rows={2}
                maxLength={400}
                value={e.text}
                aria-label={`Note ${i + 1}`}
                onChange={(ev) => setExpect(i, { text: ev.target.value })}
              />
              {hindi ? (
                <textarea
                  className="uv-input field-sizing-content min-h-10 resize-none py-2 text-sm"
                  rows={2}
                  lang="hi"
                  value={e.textHi ?? ""}
                  placeholder="Hindi (optional; English is shown if empty)"
                  aria-label={`Note ${i + 1} in Hindi`}
                  onChange={(ev) => setExpect(i, { textHi: ev.target.value })}
                />
              ) : null}
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => {
            const last = d.expect[d.expect.length - 1];
            const from = last ? last.toDay + 1 : 0;
            set({
              expect: [
                ...d.expect,
                {
                  id: `n${Date.now().toString(36)}`,
                  fromDay: from,
                  toDay: from,
                  text: "",
                  textHi: null,
                },
              ],
            });
          }}
          disabled={d.expect.length >= 10}
          className="uv-btn-secondary inline-flex h-9 w-fit items-center gap-1.5 text-xs"
        >
          <Plus className="size-3.5" aria-hidden />
          Add a note
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-hue-lavender" aria-hidden />
          <h3 className="text-sm font-semibold">Information sheet</h3>
        </div>
        <textarea
          className="uv-input min-h-32 py-2 text-sm"
          rows={6}
          value={d.infoEn}
          maxLength={4000}
          placeholder="What happens, how long it takes, how they will feel afterwards, and when to call the clinic."
          onChange={(e) => set({ infoEn: e.target.value })}
          aria-label="Information sheet"
        />
        {hindi ? (
          <>
            <input
              className="uv-input h-10"
              lang="hi"
              value={d.titleHi}
              placeholder="Procedure name in Hindi (optional)"
              onChange={(e) => set({ titleHi: e.target.value })}
              aria-label="Procedure name in Hindi"
            />
            <textarea
              className="uv-input min-h-32 py-2 text-sm"
              rows={6}
              lang="hi"
              value={d.infoHi}
              placeholder="Information sheet in Hindi (optional)"
              onChange={(e) => set({ infoHi: e.target.value })}
              aria-label="Information sheet in Hindi"
            />
          </>
        ) : null}
      </div>

      <p className="flex items-start gap-2 rounded-xl bg-hue-amber-soft p-3 text-xs text-hue-amber">
        <Eye className="mt-0.5 size-4 shrink-0" aria-hidden />
        The patient sees exactly this text. Check fasting times and medicine
        advice for this patient before sending; English text you change is no
        longer matched by the ready-made Hindi, so update the Hindi too.
      </p>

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

/** Status pill for a plan, from the doctor's side. */
export function PlanStatus({ p }: { p: ProcedurePlanDoctorView }) {
  const [label, hue]: [string, Hue] =
    p.status === "cancelled"
      ? ["Cancelled", "rose"]
      : p.status === "done"
        ? ["Done", "mint"]
        : !p.sentAt
          ? ["Draft", "amber"]
          : p.acknowledgedAt
            ? ["Patient has read it", "teal"]
            : ["Sent, not read yet", "sky"];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        HUE_TILE[hue],
      )}
    >
      {label}
    </span>
  );
}

/** One plan as a row: name, when, where, how ready the patient is, and actions. */
export function PlanRow({
  p,
  showPatient,
  onEdit,
  onStatus,
}: {
  p: ProcedurePlanDoctorView;
  showPatient?: boolean;
  onEdit?: () => void;
  onStatus?: (s: "done" | "cancelled") => void;
}) {
  const total = p.steps.length;
  const open = p.status === "planned";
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
          <CalendarClock className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">{p.title}</p>
            <PlanStatus p={p} />
          </div>
          {showPatient ? (
            <p className="text-xs text-muted-foreground">
              {p.forName
                ? `${p.forName} (account of ${p.patientName})`
                : p.patientName}
            </p>
          ) : null}
          <p className="text-xs tabular-nums text-muted-foreground">
            {p.whenLabel}
            {p.cost ? ` · ${p.cost}` : ""}
          </p>
          {p.place ? (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3" aria-hidden />
              {p.place}
            </p>
          ) : null}
          {p.sentAt && total ? (
            <p className="text-xs text-muted-foreground">
              Patient has ticked {p.checkedCount} of {total} steps
            </p>
          ) : null}
        </div>
      </div>
      {p.recovery ? <RecoveryStrip r={p.recovery} /> : null}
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
          {onStatus && p.past ? (
            <button
              type="button"
              onClick={() => onStatus("done")}
              className="uv-btn-secondary inline-flex h-8 items-center gap-1 text-xs text-hue-mint"
            >
              <CheckCheck className="size-3.5" aria-hidden />
              Mark done
            </button>
          ) : null}
          {onStatus ? (
            <button
              type="button"
              onClick={() => onStatus("cancelled")}
              className="uv-btn-secondary inline-flex h-8 items-center gap-1 text-xs text-hue-rose"
            >
              <X className="size-3.5" aria-hidden />
              Cancel procedure
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function useStatusChange(
  replace: (p: ProcedurePlanDoctorView) => void,
  setError: (e: string | null) => void,
) {
  return useMemo(
    () => async (p: ProcedurePlanDoctorView, status: "done" | "cancelled") => {
      if (
        status === "cancelled" &&
        !(await askConfirm(
          p.sentAt
            ? `Cancel ${p.title}? The patient will be told.`
            : `Cancel ${p.title}?`,
          { confirmLabel: "Cancel it", cancelLabel: "Keep it" },
        ))
      )
        return;
      const r = await fetch(`/api/v1/doctors/me/procedures/${p.id}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const j = await r.json().catch(() => null);
      if (r.ok && j?.plan) replace(j.plan);
      else setError(j?.message ?? "Could not change the procedure.");
    },
    [replace, setError],
  );
}

const LEVEL: Record<string, string> = {
  none: "None",
  some: "A little",
  heavy: "A lot",
  same: "Same or less",
  worse: "Getting worse",
};

function painHue(pain: number, warn: boolean): Hue {
  if (warn) return "rose";
  return pain <= 3 ? "mint" : pain <= 6 ? "amber" : "peach";
}

/** Plan J2: the patient's recovery check-ins, newest warning signs first in mind. */
function RecoveryStrip({
  r,
}: {
  r: NonNullable<ProcedurePlanDoctorView["recovery"]>;
}) {
  const [open, setOpen] = useState(r.warnings > 0);
  return (
    <div className="ms-13 flex flex-col gap-2 rounded-xl border border-border bg-background p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <HeartPulse className="size-4 text-hue-rose" aria-hidden />
        <span className="font-semibold">Recovery</span>
        <span className="text-muted-foreground tabular-nums">
          {r.day == null
            ? `${r.days} days of check-ins after the procedure`
            : r.active
              ? `Day ${r.day} of ${r.days}`
              : `Check-ins ended (${r.checkins.length} of ${r.days + 1} days)`}
        </span>
        {r.warnings ? (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 font-medium",
              HUE_TILE.rose,
            )}
          >
            {r.warnings} day{r.warnings === 1 ? "" : "s"} with warning signs
          </span>
        ) : null}
        {r.checkins.length ? (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="ms-auto text-xs font-medium text-hue-teal hover:underline"
            aria-expanded={open}
          >
            {open ? "Hide check-ins" : "Show check-ins"}
          </button>
        ) : null}
      </div>
      {r.checkins.length ? (
        <div className="flex flex-wrap gap-1.5" aria-label="Pain by day">
          {r.checkins.map((c) => (
            <span
              key={c.id}
              title={`Day ${c.day}: pain ${c.pain}/10${c.warn ? `, ${c.reasons.join(", ")}` : ""}`}
              className={cn(
                "inline-flex flex-col items-center rounded-lg px-2 py-1 text-[11px] leading-tight tabular-nums",
                HUE_TILE[painHue(c.pain, c.warn)],
              )}
            >
              <span>Day {c.day}</span>
              <span className="font-semibold">{c.pain}/10</span>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No check-ins yet.</p>
      )}
      {open ? (
        <ul className="flex flex-col gap-2">
          {[...r.checkins].reverse().map((c) => (
            <li
              key={c.id}
              className={cn(
                "flex items-start gap-3 rounded-lg p-2 text-xs",
                c.warn ? "bg-hue-rose-soft/60" : "bg-muted/50",
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold tabular-nums">
                  Day {c.day} · {c.date} · pain {c.pain}/10
                </p>
                <p className="text-muted-foreground">
                  Fever: {c.fever ? "yes" : "no"} · Bleeding:{" "}
                  {LEVEL[c.bleeding] ?? c.bleeding} · Swelling or redness:{" "}
                  {LEVEL[c.swelling] ?? c.swelling}
                </p>
                {c.warn ? (
                  <p className="font-medium text-hue-rose">
                    {c.reasons.join(", ")}
                  </p>
                ) : null}
                {c.note ? <p className="mt-1">&ldquo;{c.note}&rdquo;</p> : null}
              </div>
              {c.photoUrl ? (
                <a
                  href={c.photoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.photoUrl}
                    alt={`Wound photo, day ${c.day}`}
                    className="size-16 rounded-lg object-cover"
                  />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
