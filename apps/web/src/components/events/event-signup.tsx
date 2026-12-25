"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarPlus,
  CheckCircle2,
  Hourglass,
  LogIn,
  Ticket,
  UserRound,
} from "lucide-react";
import type { EventPersonView } from "@docbook/business-logic";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { Chip } from "./event-bits";

async function call(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const json = (await res.json().catch(() => ({}))) as {
    message?: string;
    people?: EventPersonView[];
    status?: string;
  };
  if (!res.ok)
    throw new Error(json.message || "Something went wrong. Please try again.");
  return json;
}

/** Plan K1: book places for yourself and your family, or join the waitlist when it is full. */
export function EventSignup({
  slug,
  title,
  open,
  full,
  signedIn,
  canBook,
  initialPeople,
}: {
  slug: string;
  title: string;
  open: boolean;
  full: boolean;
  signedIn: boolean;
  canBook: boolean;
  initialPeople: EventPersonView[] | null;
}) {
  const [people, setPeople] = useState(initialPeople ?? []);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, dialog] = useConfirm();
  const isFull = full || false;

  const book = async (p: EventPersonView) => {
    setBusy(p.who);
    setError(null);
    setNotice(null);
    try {
      const r = await call(
        `/api/v1/events/${encodeURIComponent(slug)}/signup`,
        { who: p.who },
      );
      if (r.people) setPeople(r.people);
      setNotice(
        r.status === "confirmed"
          ? `${p.name} has a place. We will remind you the day before.`
          : `${p.name} is on the waitlist. We will tell you if a place opens up.`,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const giveUp = async (p: EventPersonView) => {
    if (!p.signup) return;
    const ok = await confirm({
      title:
        p.signup.status === "confirmed"
          ? `Give up ${p.name}'s place?`
          : `Take ${p.name} off the waitlist?`,
      description:
        "Someone waiting may get the place. You can book again later if places are free.",
      confirmLabel:
        p.signup.status === "confirmed" ? "Give up place" : "Leave waitlist",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!ok) return;
    setBusy(p.who);
    setError(null);
    setNotice(null);
    try {
      const r = await call(
        `/api/v1/me/events/signups/${encodeURIComponent(p.signup.id)}/cancel`,
      );
      if (r.people) setPeople(r.people);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const booked = people.filter((p) => p.signup);

  return (
    <section
      aria-labelledby="book-title"
      className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5"
    >
      {dialog}
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-2xl",
            HUE_TILE.mint,
          )}
        >
          <Ticket className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 id="book-title" className="font-semibold text-foreground">
            {open
              ? isFull
                ? "Join the waitlist"
                : "Book a place"
              : "Booking closed"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {open
              ? isFull
                ? "All places are taken. Join the waitlist and we will tell you if one opens up."
                : "Book for yourself or anyone in your family."
              : "Booking for this event has closed."}
          </p>
        </div>
      </div>

      {!signedIn ? (
        open ? (
          <Link
            href={`/login?next=${encodeURIComponent(`/events/${slug}`)}`}
            className="uv-btn-primary h-11 w-full gap-2 rounded-xl text-sm font-semibold"
          >
            <LogIn className="size-4" aria-hidden />
            Sign in to book
          </Link>
        ) : null
      ) : !canBook ? (
        <p className="rounded-2xl bg-muted px-3 py-2 text-sm text-muted-foreground">
          Booking needs a patient account. Sign in with your patient account to
          book a place.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {people.map((p) => (
            <li
              key={p.who}
              className="flex items-center gap-3 rounded-2xl border border-border/70 p-3"
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl",
                  HUE_TILE[p.who === "self" ? "sky" : "lavender"],
                )}
              >
                <UserRound className="size-4" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm font-medium text-foreground">
                  {p.name}
                  {p.who === "self" ? (
                    <span className="text-muted-foreground"> (you)</span>
                  ) : null}
                </span>
                {p.signup ? (
                  p.signup.status === "confirmed" ? (
                    <Chip hue="mint" className="w-fit">
                      <CheckCircle2 className="size-3.5" aria-hidden />
                      Booked · code {p.signup.code}
                    </Chip>
                  ) : (
                    <Chip hue="amber" className="w-fit">
                      <Hourglass className="size-3.5" aria-hidden />
                      Waitlist
                      {p.signup.position
                        ? ` · number ${p.signup.position}`
                        : ""}
                    </Chip>
                  )
                ) : null}
              </div>
              {p.signup ? (
                open ? (
                  <button
                    type="button"
                    disabled={busy === p.who}
                    onClick={() => void giveUp(p)}
                    className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                  >
                    {p.signup.status === "confirmed" ? "Give up" : "Leave"}
                  </button>
                ) : null
              ) : open ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void book(p)}
                  className={cn(
                    "h-9 shrink-0 rounded-xl px-3 text-sm font-semibold disabled:opacity-50",
                    isFull
                      ? "border border-border bg-card text-foreground hover:bg-muted"
                      : "uv-btn-primary",
                  )}
                >
                  {busy === p.who
                    ? "Saving…"
                    : isFull
                      ? "Join waitlist"
                      : "Book"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {signedIn && canBook && open ? (
        <p className="text-xs text-muted-foreground">
          Booking for someone not listed?{" "}
          <Link
            href="/patient/family"
            className="font-medium text-brand hover:underline"
          >
            Add them to your family
          </Link>{" "}
          first.
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-2xl bg-hue-mint-soft px-3 py-2 text-sm text-hue-mint"
        >
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-hue-rose-soft px-3 py-2 text-sm text-hue-rose"
        >
          {error}
        </p>
      ) : null}
      {booked.length ? (
        <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3">
          <a
            href={`/api/v1/events/${encodeURIComponent(slug)}/calendar`}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium text-foreground hover:bg-muted"
            aria-label={`Add ${title} to your calendar`}
          >
            <CalendarPlus className="size-4 text-hue-sky" aria-hidden />
            Add to calendar
          </a>
          <Link
            href="/patient/events"
            className="inline-flex h-9 items-center rounded-xl px-3 text-sm font-medium text-brand hover:bg-muted"
          >
            My events
          </Link>
        </div>
      ) : null}
    </section>
  );
}
