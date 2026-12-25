"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Hourglass,
  Info,
  MapPin,
  Navigation,
  QrCode,
  Search,
  UserCheck,
} from "lucide-react";
import type { MyEventSignupView } from "@docbook/business-logic";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { CampReadingPanel } from "./camp-reading";
import { EventAfterPanel } from "./event-after-panel";
import { Chip, KIND_HUE, KindTile, feeLabel } from "./event-bits";

/** Plan K1: the patient's places at camps and classes, grouped by event. */
export function MyEvents({
  initialUpcoming,
  past,
  empty,
  qr = {},
}: {
  initialUpcoming: MyEventSignupView[];
  past: MyEventSignupView[];
  empty: string;
  /** Plan K2: QR code (SVG) of each booking code, by booking id. */
  qr?: Record<string, string>;
}) {
  const [showQr, setShowQr] = useState<string | null>(null);
  const [upcoming, setUpcoming] = useState(initialUpcoming);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, dialog] = useConfirm();

  const giveUp = async (s: MyEventSignupView) => {
    const ok = await confirm({
      title:
        s.status === "confirmed"
          ? `Give up ${s.attendeeName}'s place?`
          : `Take ${s.attendeeName} off the waitlist?`,
      description: "Someone waiting may get the place.",
      confirmLabel:
        s.status === "confirmed" ? "Give up place" : "Leave waitlist",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!ok) return;
    setBusy(s.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/me/events/signups/${encodeURIComponent(s.id)}/cancel`,
        { method: "POST" },
      );
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok)
        throw new Error(json.message || "Could not cancel. Please try again.");
      setUpcoming((l) => l.filter((x) => x.id !== s.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const groups = (list: MyEventSignupView[]) => {
    const m = new Map<string, MyEventSignupView[]>();
    for (const s of list)
      m.set(s.event.slug, [...(m.get(s.event.slug) ?? []), s]);
    return [...m.values()];
  };

  const card = (list: MyEventSignupView[], isPast: boolean) => {
    const e = list[0]!.event;
    const cancelled = e.status === "cancelled";
    const after = list.find((s) => s.after)?.after ?? null;
    return (
      <li
        key={e.slug}
        className={cn(
          "flex flex-col gap-3 rounded-3xl border border-border bg-card p-5",
          isPast && !after && "opacity-80",
        )}
      >
        <div className="flex items-start gap-3">
          <KindTile kind={e.kind} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap gap-1.5">
              <Chip hue={KIND_HUE[e.kind]}>{e.kindLabel}</Chip>
              <Chip hue={e.feeInr ? "peach" : "teal"}>
                {feeLabel(e.feeInr)}
              </Chip>
              {cancelled ? <Chip hue="grey">Cancelled</Chip> : null}
            </div>
            <Link
              href={e.path}
              className="font-semibold leading-snug text-foreground hover:text-brand"
            >
              {e.title}
            </Link>
            <p className="flex items-start gap-1.5 text-sm text-foreground/80">
              <CalendarDays
                className="mt-0.5 size-4 shrink-0 text-hue-sky"
                aria-hidden
              />
              {e.whenLabel}
            </p>
            <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
              <MapPin
                className="mt-0.5 size-4 shrink-0 text-hue-peach"
                aria-hidden
              />
              {e.venue}, {e.city} · by {e.hostName}
            </p>
          </div>
        </div>
        {cancelled ? (
          <p className="flex items-start gap-2 rounded-2xl bg-hue-amber-soft px-3 py-2 text-sm">
            <Info
              className="mt-0.5 size-4 shrink-0 text-hue-amber"
              aria-hidden
            />
            {e.cancelNote
              ? `Cancelled: ${e.cancelNote}`
              : "The organiser cancelled this event."}
          </p>
        ) : null}
        <ul className="flex flex-col gap-2">
          {list.map((s) => (
            <li key={s.id} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-muted/50 px-3 py-2">
                <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
                  {s.attendeeName}
                </span>
                {s.checkedIn ? (
                  <Chip hue="teal" className="whitespace-nowrap">
                    <UserCheck className="size-3.5" aria-hidden />
                    Came
                  </Chip>
                ) : s.status === "confirmed" ? (
                  <Chip hue="mint" className="whitespace-nowrap">
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    Booked · code {s.code}
                  </Chip>
                ) : (
                  <Chip hue="amber">
                    <Hourglass className="size-3.5" aria-hidden />
                    Waitlist{s.position ? ` · number ${s.position}` : ""}
                  </Chip>
                )}
                {!isPast && !cancelled && !e.started ? (
                  <button
                    type="button"
                    disabled={busy === s.id}
                    onClick={() => void giveUp(s)}
                    className="rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground disabled:opacity-50"
                  >
                    {s.status === "confirmed" ? "Give up" : "Leave"}
                  </button>
                ) : null}
                {qr[s.id] && !isPast && !cancelled && !s.checkedIn ? (
                  <button
                    type="button"
                    aria-expanded={showQr === s.id}
                    onClick={() => setShowQr((x) => (x === s.id ? null : s.id))}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-brand hover:bg-card"
                  >
                    <QrCode className="size-3.5" aria-hidden />
                    {showQr === s.id ? "Hide QR" : "Show at the desk"}
                  </button>
                ) : null}
              </div>
              {showQr === s.id && qr[s.id] ? (
                <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-3">
                  <span
                    className="block size-32 shrink-0 [&>svg]:size-full"
                    role="img"
                    aria-label={`QR code for booking ${s.code}`}
                    dangerouslySetInnerHTML={{ __html: qr[s.id]! }}
                  />
                  <div className="flex flex-col gap-1">
                    <span className="text-sm text-muted-foreground">
                      Show this at the desk, or say the code:
                    </span>
                    <span className="font-mono text-2xl font-semibold tracking-widest text-foreground">
                      {s.code}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {s.attendeeName}
                    </span>
                  </div>
                </div>
              ) : null}
              {s.reading ? (
                <CampReadingPanel
                  r={s.reading}
                  hostName={e.hostName}
                  hostPath={e.hostPath}
                />
              ) : null}
              {s.certificate ? (
                <Link
                  href={`/patient/events/certificate/${encodeURIComponent(s.id)}`}
                  className="inline-flex w-fit items-center gap-1.5 rounded-full bg-hue-amber-soft px-3 py-1 text-sm font-medium text-hue-amber hover:opacity-90"
                >
                  <Award className="size-4" aria-hidden />
                  Certificate for {s.attendeeName}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
        {after ? (
          <EventAfterPanel
            slug={e.slug}
            title={e.title}
            hostName={e.hostName}
            after={after}
          />
        ) : null}
        {!isPast && !cancelled ? (
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/v1/events/${encodeURIComponent(e.slug)}/calendar`}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium hover:bg-muted"
            >
              <CalendarPlus className="size-4 text-hue-sky" aria-hidden />
              Add to calendar
            </a>
            {e.mapUrl ? (
              <a
                href={e.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium hover:bg-muted"
              >
                <Navigation className="size-4 text-hue-teal" aria-hidden />
                Directions
              </a>
            ) : null}
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {dialog}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-hue-rose-soft px-3 py-2 text-sm text-hue-rose"
        >
          {error}
        </p>
      ) : null}
      {upcoming.length ? (
        <ul className="flex flex-col gap-3">
          {groups(upcoming).map((g) => card(g, false))}
        </ul>
      ) : (
        <div className="flex items-start gap-3 rounded-3xl border border-dashed border-border bg-card p-5">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              HUE_TILE.sky,
            )}
          >
            <CalendarDays className="size-5" aria-hidden />
          </span>
          <p className="pt-1 text-sm text-muted-foreground">{empty}</p>
        </div>
      )}
      <Link
        href="/events"
        className="uv-btn-primary h-11 w-fit gap-2 rounded-xl px-5 text-sm font-semibold"
      >
        <Search className="size-4" aria-hidden />
        Find camps and classes
      </Link>
      {past.length ? (
        <section aria-labelledby="past" className="flex flex-col gap-3">
          <h2 id="past" className="font-heading text-lg font-semibold">
            Past
          </h2>
          <ul className="flex flex-col gap-3">
            {groups(past).map((g) => card(g, true))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
