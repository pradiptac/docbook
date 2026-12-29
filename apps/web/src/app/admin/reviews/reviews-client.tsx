"use client";

import { useCallback, useEffect, useState } from "react";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

type ReviewRow = {
  kind: "doctor" | "clinic";
  id: string;
  rating: number;
  comment: string | null;
  hidden: boolean;
  flagged: boolean;
  patient: { name: string };
  doctor?: { displayName: string | null; slug: string };
  clinic?: { name: string; slug: string };
};

const COLUMNS: DataListColumn[] = [
  { id: "rating", header: "Rating", align: "right" },
  { id: "kind", header: "Kind" },
  { id: "about", header: "About" },
  { id: "patient", header: "Patient" },
  { id: "comment", header: "Review" },
  { id: "hidden", header: "Hidden" },
  { id: "flagged", header: "Flagged" },
  { id: "actions", header: "Actions", actions: true },
];

async function fetchReviews(flaggedOnly: boolean): Promise<ReviewRow[] | null> {
  const res = await fetch(`/api/v1/admin/reviews${flaggedOnly ? "?flagged=1" : ""}`).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json().catch(() => null)) as { results?: ReviewRow[] } | null;
  return body?.results ?? [];
}

export function AdminReviewsClient() {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((r: ReviewRow[] | null) => {
    if (!r) {
      setError("Could not load reviews.");
      return;
    }
    setError(null);
    setRows(r);
  }, []);

  const load = useCallback(async () => apply(await fetchReviews(flaggedOnly)), [apply, flaggedOnly]);

  useEffect(() => {
    let alive = true;
    void fetchReviews(flaggedOnly).then((r) => {
      if (alive) apply(r);
    });
    return () => {
      alive = false;
    };
  }, [apply, flaggedOnly]);

  async function moderate(
    id: string,
    kind: "doctor" | "clinic",
    patch: { hidden?: boolean; flagged?: boolean },
  ) {
    setError(null);
    const res = await fetch(`/api/v1/admin/reviews/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...patch, kind }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Moderation failed.");
      return;
    }
    await load();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Reviews
          </h1>
          <p className="text-sm text-muted-foreground">
            Doctor and clinic reviews — hide or clear patient reports.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={flaggedOnly}
            onChange={(e) => setFlaggedOnly(e.target.checked)}
          />
          Flagged only
        </label>
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <DataList
        listId="admin-reviews"
        label="Reviews"
        columns={COLUMNS}
        rows={rows.map((r) => {
          const buttons = (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="uv-btn-ghost h-9 text-sm"
                onClick={() =>
                  void moderate(r.id, r.kind, { hidden: !r.hidden })
                }
              >
                {r.hidden ? "Unhide" : "Hide"}
              </button>
              <button
                type="button"
                className="uv-btn-ghost h-9 text-sm"
                onClick={() =>
                  void moderate(r.id, r.kind, { flagged: !r.flagged })
                }
              >
                {r.flagged ? "Clear flag" : "Flag"}
              </button>
            </div>
          );
          return {
            id: `${r.kind}-${r.id}`,
            cells: {
              rating: { v: r.rating, node: `${r.rating}★` },
              kind: { v: r.kind === "clinic" ? "Clinic" : "Doctor" },
              about: {
                v:
                  r.kind === "clinic"
                    ? (r.clinic?.name ?? r.clinic?.slug)
                    : (r.doctor?.displayName ?? r.doctor?.slug),
              },
              patient: { v: r.patient.name },
              comment: { v: r.comment, node: r.comment ? <span className="line-clamp-3 min-w-56">{r.comment}</span> : null },
              hidden: { v: r.hidden ? "Yes" : "No" },
              flagged: { v: r.flagged ? "Yes" : "No" },
              actions: { v: null, node: buttons },
            },
            card: (
              <div className="uv-panel flex flex-col gap-2 p-4">
                <p className="font-medium">
                  {r.rating}★ {r.kind === "clinic" ? "Clinic" : "Doctor"} ·{" "}
                  {r.kind === "clinic"
                    ? (r.clinic?.name ?? r.clinic?.slug)
                    : (r.doctor?.displayName ?? r.doctor?.slug)}{" "}
                  , {r.patient.name}
                  {r.hidden ? ", hidden" : ""}
                  {r.flagged ? ", flagged" : ""}
                </p>
                {r.comment ? (
                  <p className="text-sm text-muted-foreground">{r.comment}</p>
                ) : null}
                {buttons}
              </div>
            ),
          };
        })}
        empty={<p className="text-sm text-muted-foreground">No reviews.</p>}
      />
    </div>
  );
}
