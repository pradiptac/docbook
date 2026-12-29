"use client";

import { useMemo, useState } from "react";
import { EyeOff, MessageSquareReply, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "rating", header: "Stars", align: "right" },
  { id: "comment", header: "Review" },
  { id: "date", header: "Date" },
  { id: "reply", header: "Your reply" },
  { id: "state", header: "Status" },
];

export type ProviderReview = {
  id: string;
  kind: "doctor" | "clinic";
  rating: number;
  comment: string | null;
  patientName: string;
  createdAt: string;
  hidden: boolean;
  replyText: string | null;
  repliedAt: string | null;
};

const SUGGESTIONS = [
  "Thank you for your kind words. Wishing you good health!",
  "Thank you for visiting. We're glad you're feeling better.",
  "Thank you for the feedback. We're sorry about the wait and are working to shorten it.",
];

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" aria-label={`${value} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden
          className={cn("size-3.5", i <= value ? "fill-amber-400 text-amber-400" : "text-foreground/20")}
        />
      ))}
    </span>
  );
}

function ReviewCard({ review }: { review: ProviderReview }) {
  const [reply, setReply] = useState(review.replyText);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(review.replyText ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(text: string) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/me/reviews/${encodeURIComponent(review.id)}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: review.kind, text }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError("Could not save the reply.");
      return;
    }
    setReply(text.trim() || null);
    setEditing(false);
  }

  return (
        <div className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
            {review.patientName.charAt(0)}
          </span>
          <div>
            <p className="text-sm font-semibold">{review.patientName}</p>
            <p className="text-xs text-muted-foreground">
              {formatDate(review.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {review.hidden ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
              <EyeOff className="size-3" aria-hidden /> Hidden by moderation
            </span>
          ) : null}
          <Stars value={review.rating} />
        </div>
      </div>
      {review.comment ? <p className="text-sm leading-relaxed text-foreground/85">{review.comment}</p> : null}

      {reply && !editing ? (
        <div className="rounded-xl bg-brand-soft/60 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-brand">Your public reply</p>
            <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Edit
            </button>
          </div>
          <p className="mt-1 text-sm text-foreground/85">{reply}</p>
        </div>
      ) : editing ? (
        <div className="db-pop-in flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setDraft(s)}
                className="max-w-full truncate rounded-full bg-muted px-3 py-1 text-xs text-foreground/80 hover:bg-muted/70"
              >
                {s}
              </button>
            ))}
          </div>
          <textarea
            className="uv-input min-h-24 py-2 text-sm"
            maxLength={1000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a short, kind reply. It is shown publicly under the review."
          />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !draft.trim()} onClick={() => void save(draft)} className="uv-btn-primary h-8 px-3 text-xs">
              {busy ? "Saving…" : reply ? "Update reply" : "Post reply"}
            </button>
            {reply ? (
              <button type="button" disabled={busy} onClick={() => void save("")} className="uv-btn-ghost h-8 px-3 text-xs text-destructive">
                Remove reply
              </button>
            ) : null}
            <button type="button" onClick={() => setEditing(false)} className="uv-btn-ghost h-8 px-3 text-xs">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex h-8 w-fit items-center gap-1.5 rounded-[10px] border border-dashed border-brand/40 px-3 text-xs font-medium text-brand hover:bg-brand-soft"
        >
          <MessageSquareReply className="size-3.5" aria-hidden />
          Reply
        </button>
      )}
        </div>
  );
}

export function ReviewsInbox({
  items,
  averageRating,
  count,
  unanswered,
}: {
  items: ProviderReview[];
  averageRating: number | null;
  count: number;
  unanswered: number;
}) {
  const [filter, setFilter] = useState<"all" | "unanswered" | "low">("all");
  const shown = useMemo(
    () =>
      items.filter((r) =>
        filter === "unanswered" ? !r.replyText : filter === "low" ? r.rating <= 3 : true,
      ),
    [items, filter],
  );
  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: items.filter((r) => r.rating === s && !r.hidden).length }));
  const max = Math.max(1, ...dist.map((d) => d.n));

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <div className="uv-panel flex flex-col items-center justify-center gap-1 px-8 py-5">
          <p className="font-heading text-4xl font-semibold">{averageRating ? averageRating.toFixed(1) : "–"}</p>
          <Stars value={Math.round(averageRating ?? 0)} />
          <p className="text-xs text-muted-foreground">{count} review{count === 1 ? "" : "s"}</p>
        </div>
        <div className="uv-panel flex flex-col justify-center gap-1.5 p-5">
          {dist.map((d) => (
            <div key={d.s} className="flex items-center gap-2 text-xs">
              <span className="w-3 text-muted-foreground">{d.s}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(d.n / max) * 100}%` }} />
              </span>
              <span className="w-6 text-right text-muted-foreground">{d.n}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", `All (${items.length})`],
            ["unanswered", `Needs a reply (${unanswered})`],
            ["low", "3 stars or less"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={cn(
              "h-8 rounded-full px-3.5 text-xs font-medium transition-colors",
              filter === key ? "bg-foreground text-background" : "bg-muted text-foreground/80 hover:bg-muted/70",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="uv-panel px-6 py-12 text-center text-sm text-muted-foreground">
          {items.length === 0
            ? "No reviews yet. Patients can review after a completed visit."
            : "Nothing here. Nice work!"}
        </div>
      ) : (
        <DataList
          listId={`${shown[0]!.kind}-reviews`}
          label="Reviews"
          columns={COLUMNS}
          cardsClassName="flex flex-col gap-3"
          rows={shown.map((r) => ({
            id: r.id,
            cells: {
              patient: { v: r.patientName },
              rating: { v: r.rating },
              comment: { v: r.comment },
              date: { v: formatDate(r.createdAt), sort: r.createdAt },
              reply: { v: r.replyText },
              state: { v: r.hidden ? "Hidden by moderation" : "Public" },
            },
            card: <ReviewCard review={r} />,
          }))}
        />
      )}
    </div>
  );
}
