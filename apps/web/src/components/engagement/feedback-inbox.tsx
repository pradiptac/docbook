"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, MessageSquareQuote, Phone, Star } from "lucide-react";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "score", header: "Score", align: "right" },
  { id: "patient", header: "Patient" },
  { id: "visit", header: "Visit" },
  { id: "doctor", header: "Doctor" },
  { id: "comment", header: "Comment" },
  { id: "followed", header: "Followed up" },
  { id: "note", header: "Follow-up note" },
  { id: "actions", header: "Actions", actions: true },
];

export type FeedbackItem = {
  id: string;
  score: number;
  comment: string | null;
  createdAt: string;
  visitAt: string;
  patient: string;
  phone: string | null;
  doctor: string;
  handledAt: string | null;
  handledNote: string | null;
};

type Props = {
  scope: "clinic" | "doctor";
  basePath: string;
  filter: "all" | "low" | "open";
  nps: { score: number | null; responses: number; promoters: number; detractors: number };
  open: number;
  /** Happy patients asked for a public review, and how many wrote one. */
  reviewAsks?: { asked: number; reviewed: number };
  items: FeedbackItem[];
  showDoctor?: boolean;
};

const day = (iso: string) => formatDate(iso);

function scoreTone(s: number) {
  if (s >= 9) return "bg-brand-soft text-brand";
  if (s >= 7) return "bg-muted text-foreground";
  return "bg-info-soft text-info";
}

/** Post-visit 0–10 scores with a follow-up loop for the low ones. */
export function FeedbackInbox({ scope, basePath, filter, nps, open, reviewAsks, items, showDoctor }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle(id: string) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/me/feedback-inbox/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ scope, note }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError("Could not save. Please try again.");
      return;
    }
    setEditing(null);
    setNote("");
    router.refresh();
  }

  const passive = nps.responses - nps.promoters - nps.detractors;
  const pct = (n: number) => (nps.responses ? Math.round((n / nps.responses) * 100) : 0);
  const tabs = [
    { key: "all", label: "All" },
    { key: "open", label: `Needs a call${open ? ` · ${open}` : ""}` },
    { key: "low", label: "Low scores" },
  ] as const;

  const callLink = (f: FeedbackItem) => (
    f.phone ? (
      <a href={`tel:${f.phone}`} className="uv-btn-secondary h-8 gap-1.5 px-3 text-xs">
        <Phone className="size-3.5" aria-hidden /> Call
      </a>
    ) : null
  );
  const noteForm = (f: FeedbackItem) => (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input
        className="uv-input h-9 flex-1"
        placeholder="What did you do? (optional)"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Follow-up note"
      />
      <div className="flex gap-2">
        <button type="button" className="uv-btn-primary h-9 px-3 text-sm" disabled={busy} onClick={() => void handle(f.id)}>
          Save
        </button>
        <button type="button" className="uv-btn-ghost h-9 px-3 text-sm" onClick={() => setEditing(null)}>
          Cancel
        </button>
      </div>
    </div>
  );
  const markButton = (f: FeedbackItem) => (
    <button
      type="button"
      className="w-fit text-xs font-medium text-brand hover:underline"
      onClick={() => {
        setEditing(f.id);
        setNote("");
      }}
    >
      Mark as followed up
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <section className="uv-panel grid gap-4 p-4 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex flex-col">
          <span className="text-xs font-medium text-muted-foreground">Net promoter score · 90 days</span>
          <span className="text-3xl font-semibold tabular-nums">{nps.score ?? "—"}</span>
          <span className="text-xs text-muted-foreground">{nps.responses} {nps.responses === 1 ? "response" : "responses"}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label="Promoters, passives and detractors">
            <span className="bg-brand" style={{ width: `${pct(nps.promoters)}%` }} />
            <span className="bg-brand/30" style={{ width: `${pct(passive)}%` }} />
            <span className="bg-info/45" style={{ width: `${pct(nps.detractors)}%` }} />
          </div>
          <div className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
            <span>Loved it (9–10): {nps.promoters}</span>
            <span>Okay (7–8): {passive}</span>
            <span>Unhappy (0–6): {nps.detractors}</span>
          </div>
          {reviewAsks?.asked ? (
            <p className="flex items-center gap-1.5 text-xs text-hue-amber">
              <Star className="size-3.5 shrink-0" aria-hidden />
              {reviewAsks.asked} happy {reviewAsks.asked === 1 ? "patient was" : "patients were"} asked for a public review · {reviewAsks.reviewed} wrote one
            </p>
          ) : (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Star className="size-3.5 shrink-0" aria-hidden />
              Patients who score 9 or 10 are asked to leave a public review.
            </p>
          )}
        </div>
      </section>

      <nav className="flex flex-wrap gap-1.5" aria-label="Filter feedback">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.key === "all" ? basePath : `${basePath}?filter=${t.key}`}
            aria-current={filter === t.key ? "page" : undefined}
            className={`inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium ${
              filter === t.key ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}

      {items.length === 0 ? (
        <div className="uv-panel flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
          <MessageSquareQuote className="size-6 text-brand" aria-hidden />
          Nothing here yet. Patients get a short &ldquo;How was your visit?&rdquo; a few hours after each visit.
        </div>
      ) : (
        <DataList
          listId={`${scope}-feedback`}
          label="Feedback"
          columns={COLUMNS.filter((c) => showDoctor || c.id !== "doctor")}
          cardsClassName="flex flex-col gap-2"
          rows={items.map((f) => ({
            id: f.id,
            cells: {
              score: { v: f.score },
              patient: { v: f.patient },
              visit: { v: day(f.visitAt), sort: f.visitAt },
              doctor: { v: f.doctor },
              comment: { v: f.comment },
              followed: { v: f.handledAt ? day(f.handledAt) : null, sort: f.handledAt },
              note: { v: f.handledNote },
              actions: {
                v: null,
                node: (
                  <span className="flex flex-wrap items-center gap-2">
                    {callLink(f)}
                    {!f.handledAt && f.score <= 6 ? markButton(f) : null}
                  </span>
                ),
              },
            },
            detail: editing === f.id ? noteForm(f) : undefined,
            card: (
              <div className="uv-panel flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`grid size-9 place-items-center rounded-full text-sm font-semibold tabular-nums ${scoreTone(f.score)}`}
                  >
                    {f.score}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium">{f.patient}</span>
                    <span className="text-xs text-muted-foreground">
                      Visit {day(f.visitAt)}
                      {showDoctor ? ` · ${f.doctor}` : ""}
                    </span>
                  </div>
                  {callLink(f)}
                </div>
                {f.comment ? <p className="text-sm text-foreground/90">&ldquo;{f.comment}&rdquo;</p> : null}
                {f.handledAt ? (
                  <p className="inline-flex items-start gap-1.5 text-xs text-brand">
                    <CheckCircle2 className="mt-px size-3.5 shrink-0" aria-hidden />
                    Followed up {day(f.handledAt)}
                    {f.handledNote ? ` · ${f.handledNote}` : ""}
                  </p>
                ) : f.score <= 6 ? (
                  editing === f.id ? (
                    noteForm(f)
                  ) : (
                    markButton(f)
                  )
                ) : null}
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}
