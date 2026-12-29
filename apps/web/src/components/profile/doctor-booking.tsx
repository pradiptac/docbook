"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatIstDay, formatIstTime, formatPublicFee } from "@/lib/format-ist";

export type BookingDay = { date: string; slots: Array<{ startsAt: string; feePaise?: number | null }> };

export type BookingWhere = {
  key: string;
  label: string;
  /** Which place's hours to show, as the booking page and slots API take it. */
  query: { locationId?: string; associationId?: string };
  modality?: "TELEMEDICINE" | "HOME_VISIT";
  feePaise: number | null;
};

const FEW = 12;
const weekday = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });
const dayNum = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric" });
const month = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" });
const noon = (date: string) => new Date(`${date}T12:00:00+05:30`);
const firstOpen = (days: BookingDay[]) => days.find((d) => d.slots.length > 0) ?? null;
const placeKey = (w: BookingWhere) => w.query.locationId ?? w.query.associationId ?? "";

const choice = (on: boolean) =>
  cn(
    "rounded-xl border text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-brand/50",
  );

/** Where, day and time on the profile itself; the last step continues on the booking page. */
export function DoctorBooking({
  slug,
  where,
  initialDays,
  nextLabel,
}: {
  slug: string;
  where: BookingWhere[];
  /** The coming days at the first place, read on the server. */
  initialDays: BookingDay[];
  /** Next open time anywhere, for when the coming days are full. */
  nextLabel: string | null;
}) {
  const dates = initialDays.map((d) => d.date);
  const [whereKey, setWhereKey] = useState(where[0].key);
  const [daysByPlace, setDaysByPlace] = useState<Record<string, BookingDay[]>>({ [placeKey(where[0])]: initialDays });
  const [date, setDate] = useState<string | null>(firstOpen(initialDays)?.date ?? null);
  const [time, setTime] = useState<string | null>(firstOpen(initialDays)?.slots[0].startsAt ?? null);
  const [showAll, setShowAll] = useState(false);
  const [failed, setFailed] = useState(false);
  const wanted = useRef(whereKey);

  const place = where.find((w) => w.key === whereKey) ?? where[0];
  const days = daysByPlace[placeKey(place)] ?? null;
  const slots = days?.find((d) => d.date === date)?.slots ?? [];
  const shown = showAll ? slots : slots.slice(0, FEW);
  const slot = slots.find((s) => s.startsAt === time) ?? null;
  const fee = formatPublicFee(place.modality === "HOME_VISIT" ? place.feePaise : (slot?.feePaise ?? place.feePaise));

  function open(list: BookingDay[]) {
    const first = firstOpen(list);
    setDate(first?.date ?? null);
    setTime(first?.slots[0].startsAt ?? null);
    setShowAll(false);
  }

  async function pickWhere(next: BookingWhere) {
    setWhereKey(next.key);
    wanted.current = next.key;
    setFailed(false);
    const known = daysByPlace[placeKey(next)];
    if (known) {
      open(known);
      return;
    }
    setDate(null);
    setTime(null);
    try {
      const list = await Promise.all(
        dates.map(async (d): Promise<BookingDay> => {
          const qs = new URLSearchParams({ date: d, ...next.query });
          const res = await fetch(`/api/v1/doctors/${encodeURIComponent(slug)}/availability?${qs}`);
          const body = (await res.json().catch(() => null)) as { code?: string; slots?: BookingDay["slots"] } | null;
          if (!res.ok && body?.code !== "NO_AVAILABILITY") throw new Error("availability");
          return { date: d, slots: body?.slots ?? [] };
        }),
      );
      setDaysByPlace((prev) => ({ ...prev, [placeKey(next)]: list }));
      if (wanted.current === next.key) open(list);
    } catch {
      if (wanted.current === next.key) setFailed(true);
    }
  }

  const bookQuery = new URLSearchParams({ ...place.query });
  if (place.modality) bookQuery.set("modality", place.modality);
  const moreHref = `/book/${slug}?${bookQuery}`;
  if (date && time) {
    bookQuery.set("date", date);
    bookQuery.set("startsAt", time);
  }
  const dayText = date === dates[0] ? "today" : date === dates[1] ? "tomorrow" : date ? formatIstDay(noon(date)) : "";

  return (
    <section id="book" aria-labelledby="book-heading" className="scroll-mt-24">
      <h2 id="book-heading" className="font-sans text-2xl font-semibold tracking-[-0.02em] text-foreground">
        {fee === "Free" ? "Book a free consultation" : "Book a consultation"}
      </h2>

      <h3 className="mt-5 mb-2 text-sm font-semibold text-foreground">Where</h3>
      <div role="group" aria-label="Where" className="flex flex-wrap gap-2">
        {where.map((w) => (
          <button
            key={w.key}
            type="button"
            aria-pressed={w.key === whereKey}
            onClick={() => void pickWhere(w)}
            className={cn(choice(w.key === whereKey), "min-h-11 px-4 py-2 text-left")}
          >
            {w.label}
          </button>
        ))}
      </div>

      <h3 className="mt-5 mb-2 text-sm font-semibold text-foreground">Day</h3>
      <div
        role="group"
        aria-label="Day"
        aria-busy={days === null && !failed}
        className="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:grid sm:grid-cols-7 sm:gap-1.5 sm:overflow-visible sm:px-0"
      >
        {dates.map((d, i) => {
          const empty = !days?.find((x) => x.date === d)?.slots.length;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={d === date}
              aria-label={`${formatIstDay(noon(d))}${days && empty ? ", no free times" : ""}`}
              disabled={empty}
              onClick={() => {
                setDate(d);
                setTime(days?.find((x) => x.date === d)?.slots[0]?.startsAt ?? null);
                setShowAll(false);
              }}
              className={cn(
                choice(d === date),
                "flex min-w-16 shrink-0 flex-col items-center gap-0.5 px-1 py-2 sm:min-w-0",
                empty && "cursor-not-allowed border-dashed bg-transparent text-muted-foreground hover:border-border",
              )}
            >
              <span className="text-xs font-normal">{i === 0 ? "Today" : weekday.format(noon(d))}</span>
              <span className="text-lg leading-6 font-semibold tabular-nums">{dayNum.format(noon(d))}</span>
              <span className="text-xs font-normal">{month.format(noon(d))}</span>
            </button>
          );
        })}
      </div>

      <h3 className="mt-5 mb-2 text-sm font-semibold text-foreground">Time</h3>
      <div aria-live="polite">
        {failed ? (
          <p className="text-sm text-foreground/75">
            Could not load the times.{" "}
            <button type="button" onClick={() => void pickWhere(place)} className="font-semibold text-brand underline underline-offset-4">
              Try again
            </button>
          </p>
        ) : days === null ? (
          <p className="text-sm text-muted-foreground">Loading times…</p>
        ) : slots.length === 0 ? (
          <p className="text-sm text-foreground/75">
            No free times here in the next {dates.length} days.{nextLabel ? ` Next opening with this doctor: ${nextLabel}.` : ""}
          </p>
        ) : (
          <div role="group" aria-label="Time" className="flex flex-wrap gap-2">
            {shown.map((s) => (
              <button
                key={s.startsAt}
                type="button"
                aria-pressed={s.startsAt === time}
                onClick={() => setTime(s.startsAt)}
                className={cn(choice(s.startsAt === time), "h-11 px-4 tabular-nums")}
              >
                {formatIstTime(s.startsAt)}
              </button>
            ))}
            {slots.length > shown.length ? (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="h-11 px-2 text-sm font-semibold text-brand underline underline-offset-4"
              >
                {slots.length - shown.length} more times
              </button>
            ) : null}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        {slot ? (
          <Link href={`/book/${slug}?${bookQuery}`} className="uv-btn-primary h-12 rounded-xl px-8 text-[15px] font-semibold">
            Book {dayText} at {formatIstTime(slot.startsAt)}
          </Link>
        ) : (
          <Link href={moreHref} className="uv-btn-primary h-12 rounded-xl px-8 text-[15px] font-semibold">
            See later days
          </Link>
        )}
        <p className="text-[13px] text-muted-foreground">
          {fee === "Free" ? "Free for patients." : fee ? `Fee ${fee}.` : "Fee on request."} Times shown in IST.
        </p>
      </div>
    </section>
  );
}
