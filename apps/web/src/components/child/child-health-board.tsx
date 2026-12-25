"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Baby,
  Check,
  Footprints,
  Info,
  Lightbulb,
  MessageCircle,
  Ruler,
  Scale,
  Smile,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ChildHealth } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { VaccineTracker } from "@/components/engagement/vaccine-tracker";
import { formatDateKey, istDateKey } from "@/lib/format-ist";
import { GrowthChart, ordinal } from "./growth-chart";

type Measure = "weight" | "height" | "head";
type Tab = "growth" | "milestones" | "vaccines";

const MEASURES: {
  key: Measure;
  label: string;
  unit: string;
  field: "weightKg" | "heightCm" | "headCm";
  icon: LucideIcon;
  tone: string;
}[] = [
  {
    key: "weight",
    label: "Weight",
    unit: "kg",
    field: "weightKg",
    icon: Scale,
    tone: "bg-hue-peach-soft text-hue-peach",
  },
  {
    key: "height",
    label: "Height",
    unit: "cm",
    field: "heightCm",
    icon: Ruler,
    tone: "bg-hue-sky-soft text-hue-sky",
  },
  {
    key: "head",
    label: "Head size",
    unit: "cm",
    field: "headCm",
    icon: Baby,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
];

const DOMAIN: Record<
  string,
  { label: string; icon: LucideIcon; tone: string }
> = {
  social: {
    label: "Feelings and people",
    icon: Smile,
    tone: "bg-hue-rose-soft text-hue-rose",
  },
  talk: {
    label: "Talking",
    icon: MessageCircle,
    tone: "bg-hue-sky-soft text-hue-sky",
  },
  move: {
    label: "Moving",
    icon: Footprints,
    tone: "bg-hue-mint-soft text-hue-mint",
  },
  think: {
    label: "Learning",
    icon: Lightbulb,
    tone: "bg-hue-amber-soft text-hue-amber",
  },
};

function ageGroup(m: number) {
  return m < 24 ? `By ${m} months` : `By ${m / 12} years`;
}

async function send<T>(
  url: string,
  method: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as
    (T & { message?: string }) | null;
  if (!res.ok)
    throw new Error(data?.message ?? "Something went wrong. Please try again.");
  return data as T;
}

function Stat({
  icon: Icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="uv-panel flex items-center gap-3 p-3">
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="font-heading text-lg font-semibold leading-tight tabular-nums">
          {value}
        </span>
        <span className="truncate text-xs text-muted-foreground">{hint}</span>
      </div>
    </div>
  );
}

export function ChildHealthBoard({
  initial,
  mode,
  patientKey,
}: {
  initial: ChildHealth;
  mode: "parent" | "doctor";
  /** Doctor only: the "parentUserId:memberId" key. */
  patientKey?: string;
}) {
  const [child, setChild] = useState(initial);
  const [tab, setTab] = useState<Tab>("growth");
  const [measure, setMeasure] = useState<Measure>(() =>
    initial.growth.weight.available ? "weight" : "height",
  );
  const [form, setForm] = useState({
    measuredOn: istDateKey(),
    weightKg: "",
    heightCm: "",
    headCm: "",
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const base =
    mode === "parent"
      ? `/api/v1/me/children/${child.key}`
      : `/api/v1/doctors/me/patients/${encodeURIComponent(patientKey ?? "")}/growth`;
  const growthUrl = mode === "parent" ? `${base}/growth` : base;

  async function run(tag: string, fn: () => Promise<ChildHealth>) {
    setBusy(tag);
    setError(null);
    try {
      setChild(await fn());
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function addReading(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run("add", () =>
      send<ChildHealth>(growthUrl, "POST", {
        measuredOn: form.measuredOn,
        weightKg: form.weightKg || null,
        heightCm: form.heightCm || null,
        headCm: form.headCm || null,
      }),
    );
    if (ok) setForm((f) => ({ ...f, weightKg: "", heightCm: "", headCm: "" }));
  }

  const g = child.growth[measure];
  const meta = MEASURES.find((m) => m.key === measure)!;
  const notYet = child.milestones.filter((m) => m.state === "not_yet");
  const now = child.milestones.filter((m) => m.state === "now");
  const ages = [...new Set(child.milestones.map((m) => m.months))];
  const shownAges = ages.filter((a) => a <= child.ageMonths + 6);
  const nextVaccine = child.vaccines.items.find((i) => i.state !== "given");
  const watchCount = child.summary.growthWatch;
  const firstName = child.name.split(" ")[0] || child.name;

  const tabs: { key: Tab; label: string; icon: LucideIcon; badge: number }[] = [
    { key: "growth", label: "Growth", icon: Ruler, badge: watchCount },
    {
      key: "milestones",
      label: "Milestones",
      icon: Sparkles,
      badge: notYet.length,
    },
    {
      key: "vaccines",
      label: "Vaccines",
      icon: Syringe,
      badge: child.summary.vaccinesOverdue,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          icon={Ruler}
          tone="bg-hue-teal-soft text-hue-teal"
          label="Growth"
          value={
            watchCount
              ? `${watchCount} to ask about`
              : child.measurements.length
                ? "On track"
                : "No readings"
          }
          hint={
            child.measurements[0]
              ? `Last reading ${formatDateKey(child.measurements[0].measuredOn)}`
              : "Add a weight or height"
          }
        />
        <Stat
          icon={Sparkles}
          tone="bg-hue-amber-soft text-hue-amber"
          label="Milestones"
          value={
            notYet.length
              ? `${notYet.length} not yet`
              : `${child.milestones.filter((m) => m.state === "done").length} ticked`
          }
          hint={
            now.length
              ? `${now.length} to look out for now`
              : "Nothing new right now"
          }
        />
        <Stat
          icon={Syringe}
          tone={
            child.summary.vaccinesOverdue
              ? "bg-hue-rose-soft text-hue-rose"
              : "bg-hue-mint-soft text-hue-mint"
          }
          label="Vaccines"
          value={
            child.summary.vaccinesOverdue
              ? `${child.summary.vaccinesOverdue} overdue`
              : `${child.vaccines.counts.given} of ${child.vaccines.items.length} given`
          }
          hint={
            nextVaccine
              ? `Next: ${nextVaccine.label}, ${formatDateKey(nextVaccine.dueOn)}`
              : "All done"
          }
        />
      </div>

      {!child.sex ? (
        mode === "parent" ? (
          <div className="uv-panel flex flex-wrap items-center gap-3 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
              <Info className="size-5" aria-hidden />
            </span>
            <p className="min-w-0 flex-1 text-sm">
              Is {firstName} a girl or a boy? Girls and boys have different WHO
              growth curves.
            </p>
            <div className="flex gap-2">
              {(["female", "male"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    void run("sex", () =>
                      send<ChildHealth>(base, "PATCH", { sex: s }),
                    )
                  }
                  className="uv-btn-secondary h-9 px-4 text-sm"
                >
                  {s === "female" ? "Girl" : "Boy"}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            The family has not set girl or boy, so the WHO curves are not shown
            yet.
          </p>
        )
      ) : null}

      <div
        role="tablist"
        aria-label={`${firstName}'s health`}
        className="flex flex-wrap gap-2"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm transition-colors ${
              tab === t.key
                ? "border-brand bg-brand-soft text-brand"
                : "border-border hover:border-brand"
            }`}
          >
            <t.icon className="size-4" aria-hidden />
            {t.label}
            {t.badge ? (
              <span className="rounded-full bg-hue-amber-soft px-1.5 text-xs tabular-nums text-hue-amber">
                {t.badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {tab === "growth" ? (
        <div className="flex flex-col gap-4">
          <form
            onSubmit={addReading}
            className="uv-panel flex flex-col gap-3 p-4"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-peach-soft text-hue-peach">
                <Scale className="size-5" aria-hidden />
              </span>
              <div className="flex flex-col">
                <h2 className="font-heading text-base font-medium">
                  {mode === "parent"
                    ? "Add a reading"
                    : "Record today's measurements"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Fill in what you measured; the rest can stay empty.
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="flex flex-col gap-1 text-sm font-medium">
                Date
                <DateField
                  value={form.measuredOn}
                  onChange={(v) => setForm((f) => ({ ...f, measuredOn: v }))}
                  max={istDateKey()}
                  min={child.dob}
                />
              </label>
              {MEASURES.map((m) => (
                <label
                  key={m.key}
                  className="flex flex-col gap-1 text-sm font-medium"
                >
                  {m.label} ({m.unit})
                  <input
                    inputMode="decimal"
                    className="uv-field"
                    value={form[m.field]}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [m.field]: e.target.value }))
                    }
                    placeholder={
                      m.key === "weight"
                        ? "e.g. 8.4"
                        : m.key === "height"
                          ? "e.g. 71.5"
                          : "e.g. 44"
                    }
                  />
                </label>
              ))}
            </div>
            <button
              type="submit"
              disabled={
                busy !== null ||
                (!form.weightKg && !form.heightCm && !form.headCm)
              }
              className="uv-btn-primary h-10 w-fit px-4 text-sm"
            >
              {busy === "add" ? "Saving…" : "Save reading"}
            </button>
          </form>

          <div className="uv-panel flex flex-col gap-3 p-4">
            <div className="flex flex-wrap gap-2">
              {MEASURES.map((m) => {
                const latest = child.growth[m.key].latest;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMeasure(m.key)}
                    aria-pressed={measure === m.key}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                      measure === m.key
                        ? "border-brand bg-brand-soft/60"
                        : "border-border hover:border-brand"
                    }`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-lg ${m.tone}`}
                    >
                      <m.icon className="size-4" aria-hidden />
                    </span>
                    <span className="flex flex-col">
                      <span className="text-xs text-muted-foreground">
                        {m.label}
                      </span>
                      <span className="text-sm font-medium tabular-nums">
                        {latest ? `${latest.value} ${m.unit}` : "—"}
                        {latest?.percentile != null ? (
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            {ordinal(latest.percentile)}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {g.flags.map((f) => (
              <p
                key={f.text}
                className={`flex items-start gap-2 rounded-xl p-3 text-sm ${
                  f.tone === "watch"
                    ? "bg-hue-amber-soft text-foreground"
                    : "bg-hue-sky-soft text-foreground"
                }`}
              >
                {f.tone === "watch" ? (
                  <TriangleAlert
                    className="mt-0.5 size-4 shrink-0 text-hue-amber"
                    aria-hidden
                  />
                ) : (
                  <Info
                    className="mt-0.5 size-4 shrink-0 text-hue-sky"
                    aria-hidden
                  />
                )}
                {f.text}
              </p>
            ))}

            {!child.sex ? null : g.available && g.window ? (
              <>
                <GrowthChart
                  curves={g.curves}
                  points={g.points}
                  window={g.window}
                  unit={meta.unit}
                  label={meta.label}
                />
                {!g.points.length ? (
                  <p className="text-sm text-muted-foreground">
                    No {meta.label.toLowerCase()} readings yet. Add one above to
                    see where {firstName} sits.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                WHO {meta.label.toLowerCase()} curves stop at 5 years. Height is
                charted up to 19 years.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Children grow at their own pace. A line that stays roughly
              parallel to the curves is what matters most. This chart is for
              tracking, not diagnosis.
            </p>
          </div>

          {child.measurements.length ? (
            <div className="uv-panel overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">Date</th>
                    <th className="px-2 py-2 text-right font-medium">Weight</th>
                    <th className="px-2 py-2 text-right font-medium">Height</th>
                    <th className="px-2 py-2 text-right font-medium">Head</th>
                    <th className="px-2 py-2 font-medium">From</th>
                    <th className="w-10 px-2 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {child.measurements.map((r) => {
                    const canDelete =
                      mode === "parent"
                        ? r.source === "home"
                        : r.source === "doctor";
                    return (
                      <tr key={r.id} className="border-t border-border">
                        <td className="px-4 py-2 tabular-nums">
                          {formatDateKey(r.measuredOn)}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {r.weightKg != null ? `${r.weightKg} kg` : "—"}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {r.heightCm != null ? `${r.heightCm} cm` : "—"}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums">
                          {r.headCm != null ? `${r.headCm} cm` : "—"}
                        </td>
                        <td className="px-2 py-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                              r.source === "doctor"
                                ? "bg-hue-lavender-soft text-hue-lavender"
                                : "bg-hue-peach-soft text-hue-peach"
                            }`}
                          >
                            {r.source === "doctor" ? (
                              <Stethoscope className="size-3" aria-hidden />
                            ) : (
                              <Baby className="size-3" aria-hidden />
                            )}
                            {r.source === "doctor" ? "Doctor" : "Home"}
                          </span>
                        </td>
                        <td className="px-2 py-2">
                          {canDelete ? (
                            <button
                              type="button"
                              aria-label={`Remove reading from ${formatDateKey(r.measuredOn)}`}
                              disabled={busy !== null}
                              onClick={() => {
                                if (!window.confirm("Remove this reading?"))
                                  return;
                                void run(`del-${r.id}`, () =>
                                  send<ChildHealth>(
                                    mode === "parent"
                                      ? `${growthUrl}/${r.id}`
                                      : `${base}/${r.id}`,
                                    "DELETE",
                                  ),
                                );
                              }}
                              className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-hue-rose-soft hover:text-hue-rose"
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "milestones" ? (
        <div className="flex flex-col gap-4">
          {notYet.length ? (
            <div className="flex items-start gap-3 rounded-2xl bg-hue-amber-soft p-4">
              <TriangleAlert
                className="mt-0.5 size-5 shrink-0 text-hue-amber"
                aria-hidden
              />
              <div className="flex flex-col gap-1 text-sm">
                <p className="font-medium">
                  {notYet.length === 1
                    ? "One milestone is"
                    : `${notYet.length} milestones are`}{" "}
                  not ticked yet
                </p>
                <p className="text-muted-foreground">
                  {mode === "parent"
                    ? "Children vary, and many catch up on their own. Mention these at the next visit so your doctor can take a look."
                    : "Not ticked by the family three months after the usual age."}
                </p>
              </div>
            </div>
          ) : null}
          {shownAges.map((age) => (
            <section key={age} className="uv-panel flex flex-col gap-2 p-4">
              <h3 className="text-sm font-medium text-muted-foreground">
                {ageGroup(age)}
              </h3>
              <ul className="flex flex-col gap-1.5">
                {child.milestones
                  .filter((m) => m.months === age)
                  .map((m) => {
                    const d = DOMAIN[m.domain]!;
                    const done = m.state === "done";
                    const row = (
                      <>
                        <span
                          className={`grid size-6 shrink-0 place-items-center rounded-md border ${
                            done
                              ? "border-hue-mint bg-hue-mint text-white"
                              : "border-border"
                          }`}
                          aria-hidden
                        >
                          {done ? <Check className="size-4" /> : null}
                        </span>
                        <span
                          className={`grid size-8 shrink-0 place-items-center rounded-lg ${d.tone}`}
                          title={d.label}
                        >
                          <d.icon className="size-4" aria-hidden />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="text-sm">{m.label}</span>
                          <span className="text-xs text-muted-foreground">
                            {d.label}
                            {done && m.checkedOn
                              ? ` · ticked ${formatDateKey(m.checkedOn)}`
                              : ""}
                          </span>
                        </span>
                        {m.state === "not_yet" ? (
                          <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-xs text-hue-amber">
                            Not yet
                          </span>
                        ) : m.state === "now" ? (
                          <span className="rounded-full bg-hue-sky-soft px-2 py-0.5 text-xs text-hue-sky">
                            Look out now
                          </span>
                        ) : null}
                      </>
                    );
                    return (
                      <li key={m.key}>
                        {mode === "parent" ? (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={done}
                            disabled={busy !== null}
                            onClick={() =>
                              void run(`ms-${m.key}`, () =>
                                send<ChildHealth>(`${base}/milestones`, "PUT", {
                                  milestoneKey: m.key,
                                  checked: !done,
                                }),
                              )
                            }
                            className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted"
                          >
                            {row}
                          </button>
                        ) : (
                          <div className="flex items-center gap-3 p-2">
                            {row}
                          </div>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
          <p className="text-xs text-muted-foreground">
            Based on what most children do by each age. Every child is
            different; your doctor has the final word.
          </p>
        </div>
      ) : null}

      {tab === "vaccines" ? (
        mode === "parent" ? (
          <div className="flex flex-col gap-2">
            <VaccineTracker initial={[child.vaccines]} />
            <p className="text-xs text-muted-foreground">
              Schedule from the Indian Academy of Pediatrics. Reminders come a
              few days before each dose.{" "}
              <Link
                href="/patient/vaccines"
                className="text-brand underline-offset-2 hover:underline"
              >
                All children&apos;s vaccines
              </Link>
            </p>
          </div>
        ) : (
          <div className="uv-panel flex flex-col gap-2 p-4">
            {child.vaccines.items
              .filter((i) => i.state === "overdue" || i.state === "due")
              .map((i) => (
                <div key={i.key} className="flex items-center gap-3 text-sm">
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-lg ${
                      i.state === "overdue"
                        ? "bg-hue-rose-soft text-hue-rose"
                        : "bg-hue-sky-soft text-hue-sky"
                    }`}
                  >
                    <Syringe className="size-4" aria-hidden />
                  </span>
                  <span className="flex-1">{i.label}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {i.state === "overdue" ? "Overdue since" : "Due"}{" "}
                    {formatDateKey(i.dueOn)}
                  </span>
                </div>
              ))}
            {!child.vaccines.counts.overdue && !child.vaccines.counts.due ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Check className="size-4 text-hue-mint" aria-hidden /> Nothing
                due or overdue as marked by the family.
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground">
              {child.vaccines.counts.given} of {child.vaccines.items.length}{" "}
              doses marked given by the family (IAP schedule).
            </p>
          </div>
        )
      ) : null}
    </div>
  );
}
