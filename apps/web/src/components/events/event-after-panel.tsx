"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Heart,
  Star,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import type { EventAfterView } from "@docbook/business-logic";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** Plan K3: the host's thank-you, the leaflets they shared, and a short feedback form. */
export function EventAfterPanel({
  slug,
  title,
  hostName,
  after,
}: {
  slug: string;
  title: string;
  hostName: string;
  after: EventAfterView;
}) {
  const [openLeaflet, setOpenLeaflet] = useState<string | null>(null);
  const [hindi, setHindi] = useState(false);
  const [saved, setSaved] = useState(after.myFeedback);
  const [editing, setEditing] = useState(!after.myFeedback);
  const [rating, setRating] = useState(after.myFeedback?.rating ?? 0);
  const [recommend, setRecommend] = useState<boolean | null>(
    after.myFeedback?.recommend ?? null,
  );
  const [comment, setComment] = useState(after.myFeedback?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/events/${encodeURIComponent(slug)}/feedback`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ rating, recommend, comment }),
        },
      );
      const json = (await res.json().catch(() => ({}))) as {
        message?: string;
        feedback?: EventAfterView["myFeedback"];
      };
      if (!res.ok)
        throw new Error(json.message || "Could not save. Please try again.");
      setSaved(json.feedback ?? null);
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {after.thankYouNote ? (
        <div className="flex items-start gap-3 rounded-2xl bg-hue-lavender-soft/60 p-3">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl",
              HUE_TILE.lavender,
            )}
          >
            <Heart className="size-4.5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-semibold text-foreground">
              A note from {hostName}
            </span>
            <p className="whitespace-pre-line text-sm text-foreground/85">
              {after.thankYouNote}
            </p>
            {after.thankYouOn ? (
              <span className="text-xs text-muted-foreground">
                {after.thankYouOn}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {after.leaflets.length ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <BookOpen className="size-4 text-hue-teal" aria-hidden />
              Leaflets to read
            </span>
            {after.leaflets.some((l) => l.bodyHi) ? (
              <button
                type="button"
                onClick={() => setHindi((h) => !h)}
                className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium hover:bg-muted"
              >
                {hindi ? "Read in English" : "हिंदी में पढ़ें"}
              </button>
            ) : null}
          </div>
          <ul className="flex flex-col gap-1.5">
            {after.leaflets.map((l) => {
              const open = openLeaflet === l.key;
              const body = hindi && l.bodyHi ? l.bodyHi : l.bodyEn;
              return (
                <li
                  key={l.key}
                  className="rounded-2xl border border-border bg-background"
                >
                  <button
                    type="button"
                    onClick={() => setOpenLeaflet(open ? null : l.key)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm font-medium"
                  >
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-lg",
                        HUE_TILE.teal,
                      )}
                    >
                      <BookOpen className="size-3.5" aria-hidden />
                    </span>
                    <span className="flex-1">
                      {hindi && l.titleHi ? l.titleHi : l.title}
                    </span>
                    {open ? (
                      <ChevronUp
                        className="size-4 text-muted-foreground"
                        aria-hidden
                      />
                    ) : (
                      <ChevronDown
                        className="size-4 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                  </button>
                  {open ? (
                    <p className="whitespace-pre-line border-t border-border px-3 py-2.5 text-sm leading-relaxed text-foreground/85">
                      {body}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {after.feedbackOpen || saved ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-background p-3">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl",
                HUE_TILE.amber,
              )}
            >
              <Star className="size-4.5" aria-hidden />
            </span>
            <span className="text-sm font-semibold text-foreground">
              How was {title}?
            </span>
          </div>
          {saved && !editing ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span
                className="inline-flex items-center gap-0.5"
                aria-label={`You gave ${saved.rating} out of 5 stars`}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={cn(
                      "size-4",
                      n <= saved.rating
                        ? "fill-hue-amber text-hue-amber"
                        : "text-border",
                    )}
                    aria-hidden
                  />
                ))}
              </span>
              <span className="inline-flex items-center gap-1 text-hue-mint">
                <CheckCircle2 className="size-4" aria-hidden />
                Thank you for your feedback
              </span>
              {after.feedbackOpen ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="text-sm font-medium text-brand hover:underline"
                >
                  Change
                </button>
              ) : null}
            </div>
          ) : (
            <form
              className="flex flex-col gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (rating) void submit();
              }}
            >
              <div
                className="flex items-center gap-1"
                role="radiogroup"
                aria-label="Rating"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n} star${n === 1 ? "" : "s"}`}
                    onClick={() => setRating(n)}
                    className="rounded-lg p-1 hover:bg-muted"
                  >
                    <Star
                      className={cn(
                        "size-7",
                        n <= rating
                          ? "fill-hue-amber text-hue-amber"
                          : "text-border",
                      )}
                      aria-hidden
                    />
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-foreground/80">
                  Would you tell a friend about it?
                </span>
                {[
                  {
                    v: true,
                    label: "Yes",
                    icon: ThumbsUp,
                    hue: "mint" as const,
                  },
                  {
                    v: false,
                    label: "Not really",
                    icon: ThumbsDown,
                    hue: "peach" as const,
                  },
                ].map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    aria-pressed={recommend === o.v}
                    onClick={() => setRecommend(recommend === o.v ? null : o.v)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition-colors",
                      recommend === o.v
                        ? cn("border-transparent", HUE_TILE[o.hue])
                        : "border-border hover:bg-muted",
                    )}
                  >
                    <o.icon className="size-3.5" aria-hidden />
                    {o.label}
                  </button>
                ))}
              </div>
              <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
                Anything to add? (optional)
                <textarea
                  value={comment}
                  maxLength={600}
                  onChange={(e) => setComment(e.target.value)}
                  className="min-h-16 rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand/40"
                />
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={busy || !rating}
                  className="uv-btn-primary h-9 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
                >
                  Send feedback
                </button>
                {saved ? (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="h-9 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
              {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
            </form>
          )}
        </div>
      ) : null}
    </div>
  );
}
