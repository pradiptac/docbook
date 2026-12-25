"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Brain,
  CloudSun,
  Droplet,
  HeartHandshake,
  HeartPulse,
  History,
  Lock,
  Phone,
  Ruler,
  Scale,
  Share2,
  type LucideIcon,
} from "lucide-react";
import type { MyHealthChecks } from "@docbook/business-logic";
import { useLocale } from "@/components/i18n/locale-provider";
import { formatDateKey } from "@/lib/format-ist";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

type Check = MyHealthChecks["checks"][number];
type Result = NonNullable<Check["latest"]>;

const KIND: Record<string, { icon: LucideIcon; hue: Hue }> = {
  idrs: { icon: Droplet, hue: "sky" },
  phq9: { icon: CloudSun, hue: "lavender" },
  gad7: { icon: Brain, hue: "mint" },
};

/** Calm tone colours: fine, keep an eye, talk to a doctor, act soon. */
const TONE: Hue[] = ["mint", "amber", "peach", "rose"];

async function post(url: string, body: unknown, method = "POST") {
  const r = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = (await r.json().catch(() => null)) as { message?: string } | null;
  if (!r.ok) throw new Error(j?.message ?? "Try again.");
  return j;
}

/** Plan G2: diabetes risk, mood and worry checks, and the BP and weight check. */
export function HealthChecksBoard({ data }: { data: MyHealthChecks }) {
  const { t } = useLocale();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Lock className="size-3.5 shrink-0" aria-hidden />
        {t("engage.hcNotDiagnosis")}
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        {data.checks.map((c) => (
          <CheckCard
            key={c.kind}
            check={c}
            active={open === c.kind}
            onOpen={() => setOpen(c.kind)}
            helpline={data.helpline}
          />
        ))}
      </div>
      {open ? (
        <Questionnaire
          key={open}
          check={data.checks.find((c) => c.kind === open)!}
          lang={data.lang}
          helpline={data.helpline}
          onClose={() => setOpen(null)}
        />
      ) : null}
      <BodyCheck body={data.body} />
    </div>
  );
}

function CheckCard({
  check,
  active,
  onOpen,
  helpline,
}: {
  check: Check;
  active: boolean;
  onOpen: () => void;
  helpline: MyHealthChecks["helpline"];
}) {
  const { t } = useLocale();
  const k = KIND[check.kind]!;
  const Icon = k.icon;
  const r = check.latest;
  return (
    <section
      className={cn(
        "uv-panel flex flex-col gap-4 p-5",
        active && "ring-2 ring-primary/40",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-2xl",
            HUE_TILE[k.hue],
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{check.title}</h2>
            {r && check.due ? (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium",
                  HUE_TILE.amber,
                )}
              >
                {t("engage.hcDue")}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("engage.hcMinutes", { count: check.minutes })}
          </p>
        </div>
      </div>
      {r?.selfHarm && !active ? <Helpline helpline={helpline} compact /> : null}
      {r ? (
        <ResultSummary result={r} />
      ) : (
        <p className="text-sm text-muted-foreground">{check.intro}</p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onOpen}
          className="uv-btn-primary inline-flex items-center gap-1.5"
        >
          {r ? t("engage.hcAgain") : t("engage.hcTake")}
          <ArrowRight className="size-4" aria-hidden />
        </button>
        <span className="text-xs text-muted-foreground">
          {r
            ? r.dueAgain
              ? t("engage.hcDueAgain", { date: formatDateKey(r.dueAgain) })
              : t("engage.hcLast", { date: formatDateKey(r.date) })
            : t("engage.hcNever")}
        </span>
      </div>
      {check.history.length > 1 ? (
        <div className="flex items-center gap-2 border-t border-border/60 pt-3">
          <History
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <span className="text-xs text-muted-foreground">
            {t("engage.hcHistory")}
          </span>
          <ul className="flex flex-wrap gap-1.5">
            {check.history.slice(1).map((h) => (
              <li
                key={h.id}
                title={formatDateKey(h.date)}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] tabular-nums",
                  HUE_TILE[TONE[h.tone]!],
                )}
              >
                {h.score} · {formatDateKey(h.date).slice(0, 5)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function ResultSummary({ result }: { result: Result }) {
  const { t } = useLocale();
  const router = useRouter();
  const [shared, setShared] = useState(result.shared);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hue = TONE[result.tone]!;

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      await post(`/api/v1/me/health-checks/${result.id}/share`, {
        shared: !shared,
      });
      setShared(!shared);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "rounded-full px-3 py-1 text-sm font-medium",
            HUE_TILE[hue],
          )}
        >
          {result.levelName}
        </span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {t("engage.hcScore", { score: result.score, max: result.max })}
        </span>
      </div>
      <p className="text-sm leading-relaxed">{result.advice}</p>
      {result.href ? (
        <Link
          href={result.href}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          {t("engage.hcNextStep")}
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      ) : null}
      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-muted/50 p-3">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-[var(--primary)]"
          checked={shared}
          disabled={busy}
          onChange={toggle}
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            {shared ? (
              <Share2 className="size-3.5 text-hue-teal" aria-hidden />
            ) : (
              <Lock className="size-3.5 text-muted-foreground" aria-hidden />
            )}
            {t("engage.hcShare")}
          </span>
          <span className="text-xs text-muted-foreground">
            {shared ? t("engage.hcShareHint") : t("engage.hcPrivate")}
          </span>
        </span>
      </label>
      {error ? (
        <p className="text-xs text-hue-rose" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Helpline({
  helpline,
  compact = false,
}: {
  helpline: MyHealthChecks["helpline"];
  compact?: boolean;
}) {
  const { t } = useLocale();
  if (compact)
    return (
      <a
        href={`tel:${helpline.short}`}
        className="flex items-center gap-3 rounded-xl bg-hue-lavender-soft p-3 text-sm transition-colors hover:bg-hue-lavender-soft/70"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-background text-hue-lavender">
          <Phone className="size-4" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block font-medium">{t("engage.hcHelpCall")}</span>
          <span className="block text-xs text-muted-foreground">
            {t("engage.hcEmergency")}
          </span>
        </span>
      </a>
    );
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-hue-lavender/30 bg-hue-lavender-soft p-4 sm:flex-row sm:items-center"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-background text-hue-lavender">
        <HeartHandshake className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t("engage.hcHelpTitle")}</p>
        <p className="text-sm">{t("engage.hcHelpBody")}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("engage.hcEmergency")}
        </p>
      </div>
      <a
        href={`tel:${helpline.short}`}
        className="uv-btn-primary inline-flex shrink-0 items-center justify-center gap-2"
      >
        <Phone className="size-4" aria-hidden />
        {t("engage.hcHelpCall")}
      </a>
    </div>
  );
}

function Questionnaire({
  check,
  lang,
  helpline,
  onClose,
}: {
  check: Check;
  lang: string;
  helpline: MyHealthChecks["helpline"];
  onClose: () => void;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const k = KIND[check.kind]!;
  const Icon = k.icon;
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    check.questions.map((q) =>
      q.key === "age"
        ? ((check.prefill as { age?: number | null }).age ?? null)
        : null,
    ),
  );
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const harmIndex = check.questions.findIndex((q) => q.key === "harm");
  const showHelp =
    harmIndex >= 0 &&
    ((answers[harmIndex] ?? 0) > 0 || (result?.selfHarm ?? false));
  const done = answers.every((a) => a !== null);

  async function submit() {
    if (!done) {
      setError(t("engage.hcAnswerAll"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = (await post("/api/v1/me/health-checks", {
        kind: check.kind,
        answers,
        share,
        lang,
      })) as Result;
      setResult(r);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="uv-panel flex flex-col gap-5 p-5 sm:p-6"
      aria-labelledby="hc-q-title"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-2xl",
            HUE_TILE[k.hue],
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="hc-q-title" className="text-lg font-semibold">
            {check.title}
          </h2>
          <p className="text-sm text-muted-foreground">{check.intro}</p>
        </div>
      </div>

      {showHelp ? <Helpline helpline={helpline} /> : null}

      {result ? (
        <div className="flex flex-col gap-4">
          <ResultSummary result={result} />
          <button
            type="button"
            onClick={onClose}
            className="uv-btn-secondary self-start"
          >
            {t("engage.hcCancel")}
          </button>
        </div>
      ) : (
        <>
          <ol className="flex flex-col gap-4">
            {check.questions.map((q, qi) => (
              <li key={q.key}>
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 flex items-start gap-2 text-sm font-medium">
                    <span
                      className={cn(
                        "grid size-6 shrink-0 place-items-center rounded-full text-xs tabular-nums",
                        answers[qi] !== null ? HUE_TILE.teal : "bg-muted",
                      )}
                    >
                      {qi + 1}
                    </span>
                    <span>{q.text}</span>
                  </legend>
                  <div className="flex flex-wrap gap-2 ps-8">
                    {q.options.map((o, oi) => {
                      const on = answers[qi] === oi;
                      return (
                        <label
                          key={oi}
                          className={cn(
                            "cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/50",
                            on
                              ? "border-transparent bg-primary text-primary-foreground"
                              : "border-border hover:bg-muted",
                          )}
                        >
                          <input
                            type="radio"
                            name={`${check.kind}-${q.key}`}
                            className="sr-only"
                            checked={on}
                            onChange={() =>
                              setAnswers((a) =>
                                a.map((v, i) => (i === qi ? oi : v)),
                              )
                            }
                          />
                          {o}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </li>
            ))}
          </ol>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={share}
              onChange={(e) => setShare(e.target.checked)}
            />
            <Share2 className="size-3.5 text-hue-teal" aria-hidden />
            {t("engage.hcShare")}
          </label>
          {error ? (
            <p className="text-sm text-hue-rose" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="uv-btn-primary"
            >
              {t("engage.hcSubmit")}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="uv-btn-secondary"
            >
              {t("engage.hcCancel")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function BodyCheck({ body }: { body: MyHealthChecks["body"] }) {
  const { t } = useLocale();
  const router = useRouter();
  const [height, setHeight] = useState(
    body.heightCm ? String(body.heightCm) : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveHeight(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await post(
        "/api/v1/me/health-checks/height",
        { heightCm: height ? Number(height) : null },
        "PUT",
      );
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("engage.hcBody")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("engage.hcBodyIntro")}
          </p>
        </div>
        <Link
          href="/patient/health"
          className="uv-btn-secondary shrink-0 text-sm"
        >
          {t("engage.hcLogReading")}
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="uv-panel flex flex-col gap-3 p-5">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-2xl",
                HUE_TILE.rose,
              )}
            >
              <HeartPulse className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">BP</p>
              {body.bp ? (
                <p className="text-xs text-muted-foreground">
                  {t("engage.hcBpAvg", { count: body.bp.readings })}
                </p>
              ) : null}
            </div>
            {body.bp ? (
              <span className="text-2xl font-semibold tabular-nums">
                {body.bp.sys}/{body.bp.dia}
              </span>
            ) : null}
          </div>
          {body.bp ? (
            <>
              <span
                className={cn(
                  "self-start rounded-full px-3 py-1 text-sm font-medium",
                  HUE_TILE[TONE[body.bp.tone]!],
                )}
              >
                {body.bp.levelName}
              </span>
              <p className="text-sm leading-relaxed">{body.bp.advice}</p>
              <p className="text-xs tabular-nums text-muted-foreground">
                {t("engage.hcLatest", {
                  value: `${body.bp.latest.sys}/${body.bp.latest.dia}`,
                  date: formatDateKey(body.bp.latest.date),
                })}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("engage.hcBpNone")}
            </p>
          )}
        </div>
        <div className="uv-panel flex flex-col gap-3 p-5">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-2xl",
                HUE_TILE.peach,
              )}
            >
              <Scale className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">BMI</p>
              {body.weight ? (
                <p className="text-xs tabular-nums text-muted-foreground">
                  {t("engage.hcLatest", {
                    value: `${body.weight.kg} kg`,
                    date: formatDateKey(body.weight.date),
                  })}
                </p>
              ) : null}
            </div>
            {body.bmi ? (
              <span className="text-2xl font-semibold tabular-nums">
                {body.bmi.value}
              </span>
            ) : null}
          </div>
          {!body.weight ? (
            <p className="text-sm text-muted-foreground">
              {t("engage.hcWeightNone")}
            </p>
          ) : body.bmi ? (
            <>
              <span
                className={cn(
                  "self-start rounded-full px-3 py-1 text-sm font-medium",
                  HUE_TILE[TONE[body.bmi.tone]!],
                )}
              >
                {body.bmi.levelName}
              </span>
              <p className="text-sm leading-relaxed">{body.bmi.advice}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("engage.hcHeightNeeded")}
            </p>
          )}
          <form
            onSubmit={saveHeight}
            className="mt-auto flex items-end gap-2 border-t border-border/60 pt-3"
          >
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Ruler className="size-3.5" aria-hidden />
                {t("engage.hcHeight")}
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={50}
                max={250}
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="uv-btn-secondary h-9"
            >
              {t("engage.hcSave")}
            </button>
          </form>
          {error ? (
            <p className="text-xs text-hue-rose" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
