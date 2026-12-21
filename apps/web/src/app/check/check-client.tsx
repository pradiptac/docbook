"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  HeartHandshake,
  Info,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  Stethoscope,
  Video,
} from "lucide-react";
import { CmsIcon } from "@/components/cms/cms-icons";
import { HUE_TILE, hueFor } from "@/lib/hues";
import { formatIstDateTime, formatPublicFee } from "@/lib/format-ist";
import { trackEvent } from "@/lib/track";
import { cn } from "@/lib/utils";

export type CheckConcern = {
  id: string;
  slug: string;
  name: string;
  hindiName: string | null;
  kind: "PROBLEM" | "BODY_AREA";
  keywords: string[];
  sortOrder: number;
  icon: string | null;
  speciality: { slug: string; name: string };
};

type Option<T extends string> = { value: T; label: string };
type Who = "self" | "child" | "elder";
type Since = "under_2_days" | "2_to_7_days" | "over_a_week" | "months";
type RedFlag = { id: string; label: string; onlyFor?: Who };

type ApiResult = {
  result:
    | { kind: "urgent"; selfHarm: boolean }
    | { kind: "recommend"; speciality: { slug: string; name: string }; reason: string; seeSoon: boolean; onlineOk: boolean };
  concern: { slug: string; name: string } | null;
  searchHref: string | null;
  consultTopic: string | null;
  doctors: Array<{
    id: string;
    slug: string;
    displayName: string | null;
    consultationFeePaise: number | null;
    nextAvailableAt: string | null;
    city: string | null;
    speciality: string | null;
  }>;
};

const STEPS = ["What's bothering you", "Who and since when", "Warning signs"] as const;

function norm(s: string): string {
  return s.toLowerCase().replace(/['’`]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

function savedCity(): string {
  try {
    return localStorage.getItem("docbook_city") ?? "";
  } catch {
    return "";
  }
}

export function CheckClient({
  concerns,
  whoOptions,
  sinceOptions,
  redFlags,
  emergencyNumber,
  teleManasNumber,
  consultEnabled,
}: {
  concerns: CheckConcern[];
  whoOptions: Option<Who>[];
  sinceOptions: Option<Since>[];
  redFlags: RedFlag[];
  emergencyNumber: string;
  teleManasNumber: string;
  consultEnabled: boolean;
}) {
  const [step, setStep] = useState(0);
  const [query, setQuery] = useState("");
  const [concernSlug, setConcernSlug] = useState<string | null>(null);
  const [other, setOther] = useState(false);
  const [otherText, setOtherText] = useState("");
  const [who, setWho] = useState<Who | "">("");
  const [since, setSince] = useState<Since | "">("");
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ApiResult | null>(null);
  const started = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);

  const flags = useMemo(() => redFlags.filter((f) => !f.onlyFor || f.onlyFor === who), [redFlags, who]);
  const urgent = flags.some((f) => answers[f.id] === true);
  const selfHarm = answers.self_harm === true;
  const allAnswered = flags.every((f) => typeof answers[f.id] === "boolean");
  const concern = concerns.find((c) => c.slug === concernSlug) ?? null;

  const filtered = useMemo(() => {
    const q = norm(query);
    if (!q) return concerns;
    return concerns.filter((c) => [c.name, c.hindiName ?? "", c.speciality.name, ...c.keywords].some((p) => norm(p).includes(q)));
  }, [concerns, query]);
  const groups = [
    { id: "problems", label: "Problems", items: filtered.filter((c) => c.kind === "PROBLEM") },
    { id: "areas", label: "Body areas", items: filtered.filter((c) => c.kind === "BODY_AREA") },
  ].filter((g) => g.items.length);

  useEffect(() => {
    topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step, result]);

  function markStarted() {
    if (started.current) return;
    started.current = true;
    trackEvent("check_start");
  }

  function pickConcern(slug: string) {
    markStarted();
    setConcernSlug(slug);
    setOther(false);
  }

  const step1Ready = Boolean(concernSlug) || (other && otherText.trim().length >= 3);
  const step2Ready = Boolean(who && since);

  async function submit() {
    if (urgent) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/public/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          concernSlug: concernSlug ?? undefined,
          text: other ? otherText.trim() : undefined,
          who,
          since,
          redFlags: answers,
          city: savedCity() || undefined,
        }),
      });
      const body = (await res.json().catch(() => null)) as (ApiResult & { message?: string }) | null;
      if (!res.ok || !body) {
        setError(body?.message ?? "Something went wrong. Please try again.");
        return;
      }
      setResult(body);
      trackEvent("check_result", {
        urgent: body.result.kind === "urgent",
        speciality: body.result.kind === "recommend" ? body.result.speciality.slug : null,
        concern: body.concern?.slug ?? null,
        who: who || null,
      });
    } catch {
      setError("Could not reach the server. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }

  function restart() {
    setStep(0);
    setQuery("");
    setConcernSlug(null);
    setOther(false);
    setOtherText("");
    setWho("");
    setSince("");
    setAnswers({});
    setResult(null);
    setError(null);
  }

  return (
    <div ref={topRef} className="mx-auto flex w-full max-w-3xl scroll-mt-24 flex-col gap-5">
      <header className="flex flex-col gap-2">
        <span className={cn("inline-flex size-11 items-center justify-center rounded-2xl", HUE_TILE.teal)}>
          <Stethoscope className="size-5" aria-hidden />
        </span>
        <h1 className="font-sans text-3xl font-semibold tracking-[-0.02em] text-foreground sm:text-4xl">Check what you need</h1>
        <p className="max-w-xl text-[15px] text-muted-foreground">
          Three short questions to help you choose the right kind of doctor. It takes under a minute.
        </p>
      </header>

      {result ? (
        <ResultView
          data={result}
          consultEnabled={consultEnabled}
          emergencyNumber={emergencyNumber}
          teleManasNumber={teleManasNumber}
          onRestart={restart}
        />
      ) : (
        <>
          <ol className="grid grid-cols-3 gap-2" aria-label="Steps">
            {STEPS.map((label, i) => (
              <li key={label} className="flex flex-col gap-1.5">
                <span className={cn("h-1.5 rounded-full", i <= step ? "bg-brand" : "bg-muted")} aria-hidden />
                <span
                  className={cn("text-xs", i === step ? "font-semibold text-foreground" : "text-muted-foreground")}
                  aria-current={i === step ? "step" : undefined}
                >
                  {i + 1}. {label}
                </span>
              </li>
            ))}
          </ol>

          {step === 0 ? (
            <section className="uv-panel flex flex-col gap-4 p-5" aria-labelledby="q1">
              <h2 id="q1" className="text-lg font-semibold text-foreground">
                What&apos;s bothering you?
              </h2>
              <label className="relative block">
                <span className="sr-only">Search problems</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <input
                  value={query}
                  onChange={(e) => {
                    markStarted();
                    setQuery(e.target.value);
                  }}
                  placeholder="Type a problem: fever, daant dard, back pain…"
                  className="uv-input h-11 w-full pl-9 text-[15px]"
                  autoComplete="off"
                />
              </label>

              <div className="flex max-h-[26rem] flex-col gap-4 overflow-y-auto pr-1">
                {groups.map((g) => (
                  <div key={g.id} className="flex flex-col gap-2">
                    <p className="text-xs font-semibold text-muted-foreground">{g.label}</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {g.items.map((c) => {
                        const on = c.slug === concernSlug && !other;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => pickConcern(c.slug)}
                            className={cn(
                              "flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors",
                              on ? "border-brand bg-brand/5" : "border-border bg-card hover:bg-muted",
                            )}
                          >
                            <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-lg", HUE_TILE[hueFor(c.name)])}>
                              <CmsIcon name={c.icon} className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-foreground">{c.name}</span>
                              {c.hindiName ? (
                                <span lang="hi" className="block truncate text-xs text-muted-foreground">
                                  {c.hindiName}
                                </span>
                              ) : null}
                            </span>
                            {on ? <Check className="ml-auto size-4 shrink-0 text-brand" aria-hidden /> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {groups.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nothing in the list matches. Choose “Something else” below.</p>
                ) : null}
              </div>

              <div className="flex flex-col gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  aria-pressed={other}
                  onClick={() => {
                    markStarted();
                    setOther(true);
                    setConcernSlug(null);
                    if (!otherText && query) setOtherText(query);
                  }}
                  className={cn(
                    "w-fit rounded-full border px-3 py-1.5 text-sm font-medium",
                    other ? "border-brand bg-brand/5 text-foreground" : "border-border text-muted-foreground hover:bg-muted",
                  )}
                >
                  Something else
                </button>
                {other ? (
                  <input
                    value={otherText}
                    onChange={(e) => setOtherText(e.target.value)}
                    maxLength={200}
                    placeholder="Describe it in a few words"
                    className="uv-input h-11 text-[15px]"
                    autoFocus
                  />
                ) : null}
              </div>

              <div className="flex justify-end">
                <button type="button" className="uv-btn-primary h-11 gap-1.5 px-5 text-sm font-semibold" disabled={!step1Ready} onClick={() => setStep(1)}>
                  Next <ArrowRight className="size-4" aria-hidden />
                </button>
              </div>
            </section>
          ) : null}

          {step === 1 ? (
            <section className="uv-panel flex flex-col gap-4 p-5" aria-labelledby="q2">
              <h2 id="q2" className="text-lg font-semibold text-foreground">
                Who is it for and since when?
              </h2>
              {concern || otherText ? (
                <p className="text-sm text-muted-foreground">
                  About: <span className="font-medium text-foreground">{concern ? concern.name : otherText}</span>
                </p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
                  Who is it for?
                  <select className="uv-input h-11 text-[15px] font-normal" value={who} onChange={(e) => setWho(e.target.value as Who)}>
                    <option value="">Choose…</option>
                    {whoOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
                  Since when?
                  <select className="uv-input h-11 text-[15px] font-normal" value={since} onChange={(e) => setSince(e.target.value as Since)}>
                    <option value="">Choose…</option>
                    {sinceOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex justify-between">
                <button type="button" className="uv-btn-ghost h-11 gap-1.5 px-4 text-sm" onClick={() => setStep(0)}>
                  <ArrowLeft className="size-4" aria-hidden /> Back
                </button>
                <button type="button" className="uv-btn-primary h-11 gap-1.5 px-5 text-sm font-semibold" disabled={!step2Ready} onClick={() => setStep(2)}>
                  Next <ArrowRight className="size-4" aria-hidden />
                </button>
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="uv-panel flex flex-col gap-4 p-5" aria-labelledby="q3">
              <div className="flex flex-col gap-1">
                <h2 id="q3" className="text-lg font-semibold text-foreground">
                  Is any of these happening now?
                </h2>
                <p className="text-sm text-muted-foreground">These signs need urgent care, so we check them first.</p>
              </div>
              <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
                {flags.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <span className="text-[15px] text-foreground">{f.label}</span>
                    <span className="inline-flex rounded-lg bg-muted p-0.5" role="group" aria-label={f.label}>
                      {([true, false] as const).map((v) => (
                        <button
                          key={String(v)}
                          type="button"
                          aria-pressed={answers[f.id] === v}
                          onClick={() => setAnswers((a) => ({ ...a, [f.id]: v }))}
                          className={cn(
                            "h-8 min-w-14 rounded-md px-3 text-sm font-medium",
                            answers[f.id] === v
                              ? v
                                ? "bg-hue-amber-soft text-hue-amber"
                                : "bg-card text-foreground shadow-sm"
                              : "text-muted-foreground",
                          )}
                        >
                          {v ? "Yes" : "No"}
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              {!urgent ? (
                <button
                  type="button"
                  className="w-fit text-sm font-medium text-brand underline-offset-4 hover:underline"
                  onClick={() => setAnswers(Object.fromEntries(flags.map((f) => [f.id, false])))}
                >
                  None of these
                </button>
              ) : null}

              {urgent ? (
                <UrgentPanel selfHarm={selfHarm} emergencyNumber={emergencyNumber} teleManasNumber={teleManasNumber} />
              ) : null}

              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

              <div className="flex justify-between">
                <button type="button" className="uv-btn-ghost h-11 gap-1.5 px-4 text-sm" onClick={() => setStep(1)}>
                  <ArrowLeft className="size-4" aria-hidden /> Back
                </button>
                {!urgent ? (
                  <button
                    type="button"
                    className="uv-btn-primary h-11 gap-1.5 px-5 text-sm font-semibold"
                    disabled={!allAnswered || loading}
                    onClick={() => void submit()}
                  >
                    {loading ? "Checking…" : "See my result"}
                    {!loading ? <ArrowRight className="size-4" aria-hidden /> : null}
                  </button>
                ) : null}
              </div>
            </section>
          ) : null}
        </>
      )}

      <NotDiagnosis />
    </div>
  );
}

function UrgentPanel({
  selfHarm,
  emergencyNumber,
  teleManasNumber,
}: {
  selfHarm: boolean;
  emergencyNumber: string;
  teleManasNumber: string;
}) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-hue-amber/30 bg-hue-amber-soft p-4">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-hue-amber">
          <HeartHandshake className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-foreground">Please get urgent care now</p>
          <p className="text-sm text-foreground/80">
            Call {emergencyNumber} or go to the nearest emergency department. Please do not wait for an appointment.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={`tel:${emergencyNumber}`} className="uv-btn-primary h-11 gap-2 px-5 text-sm font-semibold">
          <Phone className="size-4" aria-hidden /> Call {emergencyNumber}
        </a>
        {selfHarm ? (
          <a href={`tel:${teleManasNumber}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground">
            <Phone className="size-4" aria-hidden /> Tele-MANAS {teleManasNumber}
          </a>
        ) : null}
      </div>
      {selfHarm ? (
        <p className="text-sm text-foreground/80">
          Tele-MANAS is a free, confidential mental health helpline, open all day in many Indian languages. You do not
          have to go through this alone.
        </p>
      ) : null}
    </div>
  );
}

function ResultView({
  data,
  consultEnabled,
  emergencyNumber,
  teleManasNumber,
  onRestart,
}: {
  data: ApiResult;
  consultEnabled: boolean;
  emergencyNumber: string;
  teleManasNumber: string;
  onRestart: () => void;
}) {
  const city = typeof window === "undefined" ? "" : savedCity();
  if (data.result.kind === "urgent") {
    return (
      <section className="uv-panel flex flex-col gap-4 p-5">
        <UrgentPanel selfHarm={data.result.selfHarm} emergencyNumber={emergencyNumber} teleManasNumber={teleManasNumber} />
        <button type="button" className="uv-btn-ghost h-10 w-fit gap-1.5 px-4 text-sm" onClick={onRestart}>
          <RotateCcw className="size-4" aria-hidden /> Start again
        </button>
      </section>
    );
  }
  const r = data.result;
  return (
    <section className="flex flex-col gap-4" aria-live="polite">
      <div className="uv-panel flex flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <span className={cn("inline-flex size-12 shrink-0 items-center justify-center rounded-2xl", HUE_TILE[hueFor(r.speciality.name)])}>
            <Stethoscope className="size-6" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">We suggest seeing</p>
            <h2 className="text-2xl font-semibold tracking-[-0.01em] text-foreground">{r.speciality.name}</h2>
            <p className="text-[15px] text-foreground/80">{r.reason}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.searchHref ? (
            <Link href={data.searchHref} className="uv-btn-primary h-11 gap-2 px-5 text-sm font-semibold">
              <MapPin className="size-4" aria-hidden />
              See {r.speciality.name} doctors {city ? `in ${city}` : "near you"}
            </Link>
          ) : null}
          {consultEnabled ? (
            <Link
              href={data.consultTopic ? `/consult?topic=${encodeURIComponent(data.consultTopic)}` : "/consult"}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <Video className="size-4" aria-hidden /> Consult online now
            </Link>
          ) : null}
        </div>
        {r.seeSoon ? (
          <p className="flex items-start gap-2 rounded-xl bg-hue-sky-soft px-3 py-2 text-sm text-hue-sky">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            An in-person visit in the next few days is a good idea.
          </p>
        ) : null}
      </div>

      {data.doctors.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">Soonest available</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.doctors.map((d) => (
              <li key={d.id}>
                <Link
                  href={`/doctor/${encodeURIComponent(d.slug)}`}
                  className="flex h-full flex-col gap-1.5 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-brand/40"
                >
                  <span className="font-semibold text-foreground">{d.displayName ?? "Doctor"}</span>
                  <span className="text-sm text-muted-foreground">
                    {[d.speciality, d.city].filter(Boolean).join(" · ")}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1.5 text-xs">
                    {d.nextAvailableAt ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-hue-mint-soft px-2 py-0.5 font-medium text-hue-mint">
                        <CalendarClock className="size-3" aria-hidden /> {formatIstDateTime(d.nextAvailableAt)}
                      </span>
                    ) : null}
                    {formatPublicFee(d.consultationFeePaise) ? (
                      <span className="rounded-full bg-hue-peach-soft px-2 py-0.5 font-medium text-hue-peach">
                        {formatPublicFee(d.consultationFeePaise)}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <button type="button" className="uv-btn-ghost h-10 w-fit gap-1.5 px-4 text-sm" onClick={onRestart}>
        <RotateCcw className="size-4" aria-hidden /> Start again
      </button>
    </section>
  );
}

function NotDiagnosis() {
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      This is not a diagnosis. It only helps you choose the right kind of doctor. If you feel very unwell, call 112 or go
      to the nearest hospital.
    </p>
  );
}
