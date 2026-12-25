"use client";

import { useState } from "react";
import {
  AlarmClock,
  CalendarClock,
  CheckCircle2,
  Circle,
  FileText,
  IndianRupee,
  MapPin,
  Phone,
  Stethoscope,
} from "lucide-react";
import type { MyProceduresView } from "@docbook/business-logic";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { STEP_KIND } from "./procedure-editor";
import { RecoveryCard } from "./recovery-card";

type Plan = MyProceduresView["upcoming"][number];

const COPY = {
  en: {
    ready: (d: number, t: number) => `${d} of ${t} ready`,
    next: "Next",
    from: "From",
    onDay: "On the day",
    list: "Getting ready",
    info: "About this procedure",
    ack: "I have read and understood",
    acked: (d: string) => `You confirmed you read this on ${d}`,
    cost: "Estimated cost. The final bill may differ.",
    doctor: "Planned by",
    forName: "For",
    past: "Earlier",
    done: "Done",
    cancelled: "Cancelled",
    emergency:
      "If you feel very unwell before or after the procedure, call the clinic. In an emergency, call 112.",
    failed: "Could not save. Please try again.",
  },
  hi: {
    ready: (d: number, t: number) => `${t} में से ${d} तैयार`,
    next: "अगला",
    from: "से",
    onDay: "उसी दिन",
    list: "तैयारी",
    info: "इस प्रक्रिया के बारे में",
    ack: "मैंने पढ़ और समझ लिया है",
    acked: (d: string) => `आपने ${d} को पढ़ने की पुष्टि की`,
    cost: "अनुमानित ख़र्च। अंतिम बिल अलग हो सकता है।",
    doctor: "योजना बनाई",
    forName: "किसके लिए",
    past: "पहले की",
    done: "हो गई",
    cancelled: "रद्द",
    emergency:
      "अगर प्रक्रिया से पहले या बाद में तबीयत बहुत ख़राब लगे तो क्लिनिक को फ़ोन करें। आपात स्थिति में 112 पर फ़ोन करें।",
    failed: "सेव नहीं हो सका। फिर से कोशिश करें।",
  },
};

const dmy = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000)
    .toISOString()
    .slice(0, 10);
  return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
};

function PlanCard({ initial, lang }: { initial: Plan; lang: "en" | "hi" }) {
  const c = COPY[lang];
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const total = p.steps.length;
  const done = p.steps.filter((s) => s.done).length;

  async function toggle(stepId: string, next: boolean) {
    setError(null);
    setP((x) => ({
      ...x,
      steps: x.steps.map((s) => (s.id === stepId ? { ...s, done: next } : s)),
    }));
    const r = await fetch(`/api/v1/me/procedures/${p.id}/check`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ stepId, done: next }),
    }).catch(() => null);
    if (!r?.ok) {
      setError(c.failed);
      setP((x) => ({
        ...x,
        steps: x.steps.map((s) =>
          s.id === stepId ? { ...s, done: !next } : s,
        ),
      }));
    }
  }

  async function acknowledge() {
    setBusy(true);
    setError(null);
    const r = await fetch(`/api/v1/me/procedures/${p.id}/acknowledge`, {
      method: "POST",
    }).catch(() => null);
    const j = r?.ok ? await r.json() : null;
    if (j?.acknowledgedAt)
      setP((x) => ({ ...x, acknowledgedAt: j.acknowledgedAt }));
    else setError(c.failed);
    setBusy(false);
  }

  const next = p.steps
    .filter((s) => s.at && !s.done && new Date(s.at).getTime() > now)
    .sort((a, b) => a.at!.localeCompare(b.at!))[0];

  return (
    <article
      id={p.id}
      className="uv-panel flex scroll-mt-24 flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-xl",
            HUE_TILE.peach,
          )}
        >
          <CalendarClock className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">{p.title}</h2>
          <p className="text-sm tabular-nums">{p.whenLabel}</p>
          {p.forName ? (
            <p className="text-xs text-muted-foreground">
              {c.forName}: {p.forName}
            </p>
          ) : null}
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Stethoscope className="size-3" aria-hidden />
            {c.doctor}: {p.doctorName}
          </p>
          {p.place ? (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3" aria-hidden />
              {p.place}
            </p>
          ) : null}
        </div>
        {total ? (
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums",
              done === total ? HUE_TILE.mint : HUE_TILE.sky,
            )}
          >
            {c.ready(done, total)}
          </span>
        ) : null}
      </div>

      {p.cost ? (
        <p className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-sm">
          <IndianRupee
            className="mt-0.5 size-4 shrink-0 text-hue-teal"
            aria-hidden
          />
          <span>
            <span className="font-semibold tabular-nums">{p.cost}</span>
            <span className="block text-xs text-muted-foreground">
              {c.cost}
            </span>
          </span>
        </p>
      ) : null}

      {next ? (
        <p className="flex items-start gap-2 rounded-xl bg-hue-amber-soft p-3 text-sm">
          <AlarmClock
            className="mt-0.5 size-4 shrink-0 text-hue-amber"
            aria-hidden
          />
          <span>
            <span className="font-semibold">
              {c.next}:{" "}
              {lang === "hi"
                ? `${next.atLabel} ${c.from}`
                : `${c.from} ${next.atLabel}`}
            </span>
            <span className="block">{next.text}</span>
          </span>
        </p>
      ) : null}

      {total ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{c.list}</h3>
          <ul className="flex flex-col gap-2">
            {p.steps.map((s) => {
              const k = STEP_KIND[s.kind] ?? STEP_KIND.other;
              const Icon = k.icon;
              return (
                <li key={s.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 transition-colors",
                      s.done ? "bg-hue-mint-soft/60" : "hover:bg-muted/50",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={s.done}
                      onChange={(e) => toggle(s.id, e.target.checked)}
                    />
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-lg",
                        HUE_TILE[k.hue],
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span
                        className={cn(
                          s.done && "text-muted-foreground line-through",
                        )}
                      >
                        {s.text}
                      </span>
                      <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                        {s.atLabel
                          ? lang === "hi"
                            ? `${s.atLabel} ${c.from}`
                            : `${c.from} ${s.atLabel}`
                          : c.onDay}
                      </span>
                    </span>
                    {s.done ? (
                      <CheckCircle2
                        className="size-5 shrink-0 text-hue-mint"
                        aria-hidden
                      />
                    ) : (
                      <Circle
                        className="size-5 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 rounded-xl bg-hue-lavender-soft/50 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <FileText className="size-4 text-hue-lavender" aria-hidden />
          {c.info}
        </h3>
        <div className="flex flex-col gap-2 text-sm leading-relaxed">
          {p.info.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
        {p.acknowledgedAt ? (
          <p className="flex items-center gap-1.5 text-xs font-medium text-hue-mint">
            <CheckCircle2 className="size-4" aria-hidden />
            {c.acked(dmy(p.acknowledgedAt))}
          </p>
        ) : p.status !== "cancelled" ? (
          <button
            type="button"
            onClick={acknowledge}
            disabled={busy}
            className="uv-btn-primary inline-flex h-10 w-fit items-center gap-1.5 text-sm"
          >
            <CheckCircle2 className="size-4" aria-hidden />
            {c.ack}
          </button>
        ) : null}
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Phone className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {c.emergency}
      </p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </article>
  );
}

/** Plan J1/J2: the patient's procedures (recovery first) with the getting-ready list and the information sheet. */
export function ProceduresBoard({
  data,
  empty,
}: {
  data: MyProceduresView;
  empty: string;
}) {
  const c = COPY[data.lang];
  if (!data.upcoming.length && !data.recovery.length && !data.past.length)
    return (
      <div className="uv-panel flex items-start gap-3 p-5 text-sm text-muted-foreground">
        <CalendarClock
          className="mt-0.5 size-5 shrink-0 text-hue-peach"
          aria-hidden
        />
        {empty}
      </div>
    );
  return (
    <div className="flex flex-col gap-4">
      {data.recovery.map((p) => (
        <RecoveryCard key={p.id} plan={p} lang={data.lang} />
      ))}
      {data.upcoming.map((p) => (
        <PlanCard key={p.id} initial={p} lang={data.lang} />
      ))}
      {data.past.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">
            {c.past}
          </h2>
          {data.past.map((p) => (
            <div
              key={p.id}
              id={p.id}
              className="uv-panel flex scroll-mt-24 items-start gap-3 p-4"
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-lg",
                  p.status === "cancelled" ? HUE_TILE.rose : HUE_TILE.mint,
                )}
              >
                <CalendarClock className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{p.title}</p>
                <p className="text-xs tabular-nums text-muted-foreground">
                  {p.whenLabel} · {p.doctorName}
                </p>
              </div>
              {p.status !== "planned" ? (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-medium",
                    p.status === "cancelled" ? HUE_TILE.rose : HUE_TILE.mint,
                  )}
                >
                  {p.status === "cancelled" ? c.cancelled : c.done}
                </span>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
