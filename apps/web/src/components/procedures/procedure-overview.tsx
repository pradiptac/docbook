"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  HeartPulse,
  ListChecks,
  MapPin,
  MessageSquareHeart,
  Stethoscope,
  TrendingDown,
} from "lucide-react";
import type {
  ClinicProceduresView,
  ProcedureCalendarItem,
  ProcedureOutcomes,
  ProcedureRecoveringItem,
} from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const PROCEDURE_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Procedure" },
  { id: "done", header: "Done", align: "right" },
  { id: "warn", header: "Warning signs (%)", align: "right" },
  { id: "follow", header: "Follow-up kept (%)", align: "right" },
];

const DOCTOR_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Doctor" },
  { id: "done", header: "Done", align: "right" },
  { id: "checked", header: "Checked in (%)", align: "right" },
  { id: "warn", header: "Warning signs (%)", align: "right" },
  { id: "follow", header: "Follow-up kept (%)", align: "right" },
];

const RECOVERY_COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "procedure", header: "Procedure" },
  { id: "doctor", header: "Doctor" },
  { id: "day", header: "Day" },
  { id: "today", header: "Today" },
  { id: "pain", header: "Last pain score", align: "right" },
  { id: "warning", header: "Last warning sign" },
];

const DAY = 86400_000;
const IST = 330 * 60_000;
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** yyyy-mm-dd of the IST calendar day. */
function istKey(ms: number) {
  return new Date(ms + IST).toISOString().slice(0, 10);
}
function ddmm(key: string, year = false) {
  const [y, m, d] = key.split("-");
  return year ? `${d}/${m}/${y}` : `${d}/${m}`;
}
function istTime(iso: string) {
  const d = new Date(new Date(iso).getTime() + IST);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, "0");
  return `${h % 12 || 12}:${m} ${h < 12 ? "am" : "pm"}`;
}

/** Plan J3: the next 14 days as tiles; pick a day to see who is booked in. */
export function ProcedureCalendar({
  items,
  showDoctor = false,
  linkPlans = false,
}: {
  items: ProcedureCalendarItem[];
  showDoctor?: boolean;
  linkPlans?: boolean;
}) {
  const [now] = useState(() => Date.now());
  const days = Array.from({ length: 14 }, (_, i) => {
    const key = istKey(now + i * DAY);
    const wd = new Date(now + i * DAY + IST).getUTCDay();
    return {
      key,
      weekday: WEEKDAY[wd]!,
      items: items.filter((p) => istKey(new Date(p.at).getTime()) === key),
    };
  });
  const lastKey = days[days.length - 1]!.key;
  const later = items.filter((p) => istKey(new Date(p.at).getTime()) > lastKey);
  const [picked, setPicked] = useState(
    () => days.find((d) => d.items.length)?.key ?? days[0]!.key,
  );
  const day = days.find((d) => d.key === picked) ?? days[0]!;
  const inTwoWeeks = days.reduce((n, d) => n + d.items.length, 0);

  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span
          className={cn(
            "grid size-7 place-items-center rounded-lg",
            HUE_TILE.peach,
          )}
        >
          <CalendarDays className="size-4" aria-hidden />
        </span>
        Next 14 days
        <span className="text-xs font-normal text-muted-foreground tabular-nums">
          {inTwoWeeks
            ? `${inTwoWeeks} procedure${inTwoWeeks === 1 ? "" : "s"}`
            : "Nothing booked"}
        </span>
      </h2>
      <div
        className="grid grid-cols-7 gap-1.5"
        role="tablist"
        aria-label="Pick a day"
      >
        {days.map((d, i) => (
          <button
            key={d.key}
            type="button"
            role="tab"
            aria-selected={d.key === picked}
            aria-label={`${d.weekday} ${ddmm(d.key, true)}: ${d.items.length} procedure${d.items.length === 1 ? "" : "s"}`}
            onClick={() => setPicked(d.key)}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl border px-1 py-1.5 text-xs transition-colors",
              d.key === picked
                ? "border-hue-teal bg-hue-teal-soft/60"
                : "border-border hover:bg-muted/60",
              i === 0 && d.key !== picked && "border-hue-teal/50",
            )}
          >
            <span className="text-[11px] text-muted-foreground">
              {i === 0 ? "Today" : d.weekday}
            </span>
            <span className="font-medium tabular-nums">{ddmm(d.key)}</span>
            <span
              className={cn(
                "grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-semibold tabular-nums",
                d.items.length ? HUE_TILE.peach : "text-muted-foreground/50",
              )}
            >
              {d.items.length || "·"}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2" role="tabpanel">
        <p className="text-xs font-medium text-muted-foreground tabular-nums">
          {day.weekday}, {ddmm(day.key, true)}
        </p>
        {day.items.length ? (
          <ul className="flex flex-col gap-2">
            {day.items.map((p) => {
              const ready = p.total > 0 && p.checked === p.total;
              const Row = linkPlans ? "a" : "div";
              return (
                <li key={p.id}>
                  <Row
                    {...(linkPlans ? { href: `#${p.id}` } : {})}
                    className={cn(
                      "flex items-start gap-3 rounded-xl bg-muted/40 p-3",
                      linkPlans && "transition-colors hover:bg-muted/70",
                    )}
                  >
                    <span
                      className={cn(
                        "grid min-w-16 shrink-0 place-items-center rounded-lg px-2 py-1.5 text-xs font-semibold tabular-nums",
                        p.status === "done" ? HUE_TILE.mint : HUE_TILE.sky,
                      )}
                    >
                      {istTime(p.at)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{p.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.patient}
                        {showDoctor ? ` · ${p.doctor}` : ""}
                      </p>
                      {p.place ? (
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="size-3" aria-hidden />
                          {p.place}
                        </p>
                      ) : null}
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-medium">
                        {p.total ? (
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 tabular-nums",
                              ready ? HUE_TILE.mint : HUE_TILE.amber,
                            )}
                          >
                            {p.checked} of {p.total} steps ticked
                          </span>
                        ) : null}
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5",
                            p.read
                              ? HUE_TILE.lavender
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {p.read ? "Sheet read" : "Sheet not read yet"}
                        </span>
                        {p.status === "done" ? (
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5",
                              HUE_TILE.mint,
                            )}
                          >
                            Done
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </Row>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No procedures on this day.
          </p>
        )}
        {later.length ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            {later.length} more after {ddmm(lastKey, true)}.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function Stat({
  icon: Icon,
  hue,
  label,
  value,
  sub,
  muted,
}: {
  icon: typeof HeartPulse;
  hue: Hue;
  label: string;
  value: string;
  sub?: string;
  muted?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-muted/40 p-3">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg",
          HUE_TILE[hue],
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          className={cn(
            "text-lg font-semibold tabular-nums",
            muted && "text-muted-foreground",
          )}
        >
          {value}
        </p>
        {sub ? (
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {sub}
          </p>
        ) : null}
      </div>
    </div>
  );
}

const show = (n: number | null) => (n == null ? "–" : `${n}%`);

/** Plan J3: outcome numbers for procedures in the last 90 days. */
export function ProcedureOutcomesPanel({
  o,
  byDoctor,
}: {
  o: ProcedureOutcomes;
  byDoctor?: ClinicProceduresView["byDoctor"];
}) {
  const few = o.total < o.minSample;
  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span
          className={cn(
            "grid size-7 place-items-center rounded-lg",
            HUE_TILE.teal,
          )}
        >
          <ClipboardCheck className="size-4" aria-hidden />
        </span>
        Outcomes, last {o.days} days
      </h2>
      {few ? (
        <p className="rounded-lg bg-hue-sky-soft/60 px-3 py-2 text-xs">
          Fewer than {o.minSample} procedures so far, so treat these numbers as
          early.
        </p>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={CalendarCheck}
          hue="peach"
          label="Procedures done"
          value={String(o.total)}
          sub={o.cancelled ? `${o.cancelled} cancelled` : undefined}
        />
        <Stat
          icon={BookOpenCheck}
          hue="lavender"
          label="Read the information sheet"
          value={show(o.readPct)}
          muted={few}
        />
        <Stat
          icon={ListChecks}
          hue="amber"
          label="Getting-ready steps ticked"
          value={show(o.readyPct)}
          sub="Average per patient"
          muted={few}
        />
        <Stat
          icon={MessageSquareHeart}
          hue="sky"
          label="Checked in after"
          value={show(o.checkedInPct)}
          sub={
            o.checkinDaysPct != null
              ? `${o.checkinDaysPct}% of recovery days answered`
              : undefined
          }
          muted={few}
        />
        <Stat
          icon={AlertTriangle}
          hue="rose"
          label="Had a warning sign"
          value={show(o.warnPct)}
          sub={
            o.warned
              ? `${o.warned} patient${o.warned === 1 ? "" : "s"}`
              : undefined
          }
          muted={few}
        />
        <Stat
          icon={Stethoscope}
          hue="mint"
          label="Follow-up visit kept"
          value={show(o.followUp.pct)}
          sub={
            o.followUp.due
              ? `${o.followUp.kept} of ${o.followUp.due} due`
              : "None due yet"
          }
          muted={few}
        />
        <Stat
          icon={TrendingDown}
          hue="teal"
          label="Pain, first to last check-in"
          value={o.pain ? `${o.pain.first} → ${o.pain.last}` : "–"}
          sub={
            o.pain
              ? `Out of 10, ${o.pain.n} patient${o.pain.n === 1 ? "" : "s"}`
              : "Needs two or more check-ins"
          }
          muted={few}
        />
      </div>
      {o.byProcedure.length ? (
                <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold">By procedure</h3>
          <DataList
            listId="provider-procedure-outcomes"
            label="By procedure"
            columns={PROCEDURE_COLUMNS}
            rows={o.byProcedure.map((r) => ({
              id: r.label,
              cells: {
                name: { v: r.label },
                done: { v: r.count },
                warn: { v: r.warnPct, node: show(r.warnPct) },
                follow: { v: r.followUpPct, node: show(r.followUpPct) },
              },
            }))}
          />
        </div>
      ) : null}
      {byDoctor?.length ? (
                <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold">By doctor</h3>
          <DataList
            listId="clinic-procedures-by-doctor"
            label="By doctor"
            columns={DOCTOR_COLUMNS}
            rows={byDoctor.map((r) => ({
              id: r.doctor,
              cells: {
                name: { v: r.doctor },
                done: { v: r.total },
                checked: { v: r.checkedInPct, node: show(r.checkedInPct) },
                warn: { v: r.warnPct, node: show(r.warnPct) },
                follow: { v: r.followUpPct, node: show(r.followUpPct) },
              },
            }))}
          />
        </div>
      ) : null}
    </section>
  );
}

function painHue(pain: number, warn: boolean): Hue {
  if (warn) return "rose";
  return pain <= 3 ? "mint" : pain <= 6 ? "amber" : "peach";
}

/** Plan J3 (clinic): who is recovering now, warning signs first. Summaries only. */
export function RecoveringList({
  items,
}: {
  items: ProcedureRecoveringItem[];
}) {
  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span
          className={cn(
            "grid size-7 place-items-center rounded-lg",
            HUE_TILE.rose,
          )}
        >
          <HeartPulse className="size-4" aria-hidden />
        </span>
        In recovery
        <span className="text-xs font-normal text-muted-foreground tabular-nums">
          {items.length
            ? `${items.length} patient${items.length === 1 ? "" : "s"}`
            : "No one right now"}
        </span>
      </h2>
      {items.length ? (
        <DataList
          listId="clinic-procedure-recovery"
          label="In recovery"
          columns={RECOVERY_COLUMNS}
          cardsClassName="flex flex-col gap-2"
          rows={items.map((r) => ({
            id: r.id,
            cells: {
              patient: { v: r.patient },
              procedure: { v: r.title },
              doctor: { v: r.doctor },
              day: { v: `${r.day} of ${r.days}`, sort: r.day },
              today: { v: r.checkedToday ? "Checked in" : "Not yet" },
              pain: { v: r.lastPain },
              warning: { v: r.lastWarning ? `${r.lastWarning.reasons.join(", ")} on ${r.lastWarning.date}` : null },
            },
            card: (
              <div
                className={cn(
                  "flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-start",
                  r.warnings ? "bg-hue-rose-soft/50" : "bg-muted/40",
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {r.patient}
                    <span className="font-normal text-muted-foreground"> · {r.title}</span>
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {r.doctor} · day {r.day} of {r.days} · {r.checkedToday ? "checked in today" : "no check-in today yet"}
                  </p>
                  {r.lastWarning ? (
                    <p className="mt-1 flex items-start gap-1 text-xs font-medium text-hue-rose">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      {r.lastWarning.reasons.join(", ")} on {r.lastWarning.date} (doctor alerted)
                    </p>
                  ) : null}
                </div>
                {r.pains.length ? (
                  <div
                    className="flex flex-wrap gap-1"
                    aria-label={`Pain by day: ${r.pains.map((p) => `day ${p.day} ${p.pain}`).join(", ")}`}
                  >
                    {r.pains.map((p) => (
                      <span
                        key={p.day}
                        className={cn(
                          "inline-flex flex-col items-center rounded-md px-1.5 py-0.5 text-[10px] leading-tight tabular-nums",
                          HUE_TILE[painHue(p.pain, p.warn)],
                        )}
                      >
                        <span>D{p.day}</span>
                        <span className="font-semibold">{p.pain}</span>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ),
          }))}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Patients who are in their check-in days after a procedure appear here,
          with warning signs first.
        </p>
      )}
    </section>
  );
}
