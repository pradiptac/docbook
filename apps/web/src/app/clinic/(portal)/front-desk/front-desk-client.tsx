"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, ExternalLink, MonitorPlay, RefreshCw, UserRound } from "lucide-react";
import type { FrontDeskBoard } from "@docbook/business-logic";
import { BreakControl } from "@/components/visits/break-control";
import { LateChip } from "@/components/visits/late-chip";

type Row = FrontDeskBoard["doctors"][number]["waiting"][number];

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function Token({ r, tone }: { r: Row; tone: "now" | "wait" | "booked" }) {
  const cls =
    tone === "now"
      ? "border-brand bg-brand-soft"
      : tone === "wait"
        ? "border-border bg-background"
        : "border-dashed border-border bg-transparent";
  return (
    <li className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${cls}`}>
      <span className="w-8 shrink-0 font-semibold tabular-nums text-brand">{r.token != null ? `#${r.token}` : "—"}</span>
      <span className="min-w-0 flex-1 truncate">{r.name}</span>
      {r.walkIn ? <span className="rounded bg-muted px-1 text-[10px] text-muted-foreground">walk-in</span> : null}
      {r.checkedInForm ? <span className="rounded bg-brand-soft px-1 text-[10px] text-brand">form</span> : null}
      {r.late ? <span className="rounded bg-warning-soft px-1 text-[10px] text-warning">late</span> : null}
      {r.risk ? (
        <span
          className={`rounded px-1 text-[10px] ${r.risk.level === "high" ? "bg-hue-rose-soft text-hue-rose" : "bg-hue-amber-soft text-hue-amber"}`}
          title={`No-show risk: ${r.risk.why}`}
        >
          {r.risk.level === "high" ? "may not come" : "unsure"}
        </span>
      ) : null}
      {r.patientConfirmed ? (
        <span className="rounded bg-hue-mint-soft px-1 text-[10px] text-hue-mint" title="Patient confirmed from the reminder">
          confirmed
        </span>
      ) : null}
      {tone === "booked" ? <span className="text-xs tabular-nums text-muted-foreground">{time(r.startsAt)}</span> : null}
    </li>
  );
}

export function FrontDeskClient({ initial }: { initial: FrontDeskBoard }) {
  const [board, setBoard] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/v1/clinics/me/front-desk", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setBoard(await res.json());
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 20_000);
    return () => clearInterval(id);
  }, [refresh]);

  async function callNext(doctorProfileId: string, name: string, finishOnly: boolean) {
    setBusy(doctorProfileId);
    setMsg(null);
    const res = await fetch("/api/v1/clinics/me/front-desk/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ doctorProfileId }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setMsg(
      res?.ok
        ? finishOnly
          ? `Visit finished for ${name}. Nobody else is waiting.`
          : `Called the next patient for ${name}.`
        : (body.message ?? "Could not call the next token."),
    );
    setBusy(null);
    await refresh();
  }

  const t = board.totals;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {[
          ["Waiting", t.waiting],
          ["With doctor", t.inConsult],
          ["Still to come", t.booked],
          ["Seen", t.done],
          ["No-show", t.noShow],
        ].map(([label, n]) => (
          <span key={label} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs text-muted-foreground">
            {label} <b className="tabular-nums text-foreground">{n}</b>
          </span>
        ))}
        <button type="button" onClick={() => void refresh()} className="uv-btn-ghost ml-auto h-8 gap-1.5 px-2 text-xs">
          <RefreshCw className="size-3.5" aria-hidden />
          Updated {time(board.at)}
        </button>
      </div>

      {board.onDuty.length ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">On duty today:</span>
          {board.onDuty.map((s) => (
            <span
              key={s.id}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                s.now ? "border-brand/40 bg-brand-soft text-brand" : "border-border text-muted-foreground"
              }`}
            >
              {s.now ? <span className="size-1.5 rounded-full bg-brand" aria-hidden /> : null}
              {s.name}
              {s.counter ? ` · ${s.counter}` : ""}
            </span>
          ))}
          <Link href="/clinic/roster" className="ml-1 text-brand hover:underline">
            Roster
          </Link>
        </div>
      ) : null}

      {msg ? (
        <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand" role="status">
          {msg}
        </p>
      ) : null}

      {board.doctors.length === 0 ? (
        <div className="uv-panel p-8 text-center text-sm text-muted-foreground">
          No appointments today yet. Walk-ins and bookings appear here as they come in.{" "}
          <Link href="/clinic/appointments" className="text-brand hover:underline">
            Open the queue
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {board.doctors.map((d) => (
            <section key={d.doctor.id} className="uv-panel flex flex-col gap-3 p-4">
              <header className="flex items-start gap-2">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                  <UserRound className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-semibold">{d.doctor.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {d.done} seen · {d.waiting.length} waiting
                    {d.waiting.length ? ` · ~${d.waitMin} min` : ""}
                  </p>
                </div>
                <BreakControl
                  key={`${d.doctor.id}-${d.doctor.onBreak?.startedAt ?? "none"}`}
                  variant="chip"
                  initial={d.doctor.onBreak}
                  doctorProfileId={d.doctor.id}
                  doctorName={d.doctor.name}
                  onChanged={(b) => {
                    setMsg(b ? `${d.doctor.name} is on a short break. Calling is paused for them.` : `${d.doctor.name} is back. Calling is open again.`);
                    void refresh();
                  }}
                />
                <LateChip
                  doctorProfileId={d.doctor.id}
                  doctorName={d.doctor.name}
                  minutes={d.doctor.runningLateMin}
                  onChanged={(m, n) => {
                    setMsg(
                      m
                        ? `${d.doctor.name} is running about ${m} min late. ${n} patient${n === 1 ? "" : "s"} told.`
                        : `${d.doctor.name} is back on time.`,
                    );
                    void refresh();
                  }}
                />
              </header>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Now</span>
                {d.current ? (
                  <ul>
                    <Token r={d.current} tone="now" />
                  </ul>
                ) : (
                  <p className="rounded-lg border border-dashed border-border px-2.5 py-1.5 text-sm text-muted-foreground">Room free</p>
                )}
              </div>

              {d.waiting.length ? (
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Waiting</span>
                  <ul className="flex flex-col gap-1">
                    {d.waiting.slice(0, 6).map((r) => (
                      <Token key={r.id} r={r} tone="wait" />
                    ))}
                  </ul>
                  {d.waiting.length > 6 ? <span className="text-xs text-muted-foreground">+{d.waiting.length - 6} more</span> : null}
                </div>
              ) : null}

              {d.booked.length ? (
                <details className="group">
                  <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                    {d.booked.length} still to arrive
                  </summary>
                  <ul className="mt-1 flex flex-col gap-1">
                    {d.booked.map((r) => (
                      <Token key={r.id} r={r} tone="booked" />
                    ))}
                  </ul>
                </details>
              ) : null}

              {d.doctor.onBreak && d.waiting.length ? (
                <p className="rounded-lg bg-brand-soft px-2.5 py-1.5 text-xs text-brand">
                  On a short break
                  {d.doctor.onBreak.until ? ` until about ${time(d.doctor.onBreak.until)}` : ""}. Calling resumes when they&apos;re back.
                </p>
              ) : null}
              <button
                type="button"
                disabled={(!d.waiting.length && !d.current) || busy === d.doctor.id || Boolean(d.doctor.onBreak && d.waiting.length)}
                onClick={() => void callNext(d.doctor.id, d.doctor.name, !d.waiting.length)}
                className="uv-btn-primary mt-auto h-9 gap-1.5 text-sm disabled:opacity-40"
              >
                <BellRing className="size-4" aria-hidden />
                {d.current ? (d.waiting.length ? "Finish & call next" : "Finish visit") : "Call next"}
              </button>
            </section>
          ))}
        </div>
      )}

      {board.lobby.length ? (
        <section className="uv-panel flex flex-wrap items-center gap-2 p-3 text-sm">
          <MonitorPlay className="size-4 text-brand" aria-hidden />
          <span className="text-muted-foreground">Waiting-room TV:</span>
          {board.lobby.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
              {l.name} <ExternalLink className="size-3" aria-hidden />
            </a>
          ))}
          <Link href="/clinic/appointments" className="ml-auto text-xs text-muted-foreground hover:text-foreground">
            Check patients in from the queue →
          </Link>
        </section>
      ) : null}
    </div>
  );
}
