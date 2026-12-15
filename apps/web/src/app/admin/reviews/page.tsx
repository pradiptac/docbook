"use client";

import { useCallback, useEffect, useState } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";

type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  hidden: boolean;
  flagged: boolean;
  patient: { name: string };
  doctor: { displayName: string | null; slug: string };
};

export default function AdminReviewsPage() {
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/v1/admin/reviews");
    if (!res.ok) {
      setError("Could not load reviews.");
      return;
    }
    const body = (await res.json()) as { results: ReviewRow[] };
    setRows(body.results);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function moderate(
    id: string,
    patch: { hidden?: boolean; flagged?: boolean },
  ) {
    setError(null);
    const res = await fetch(`/api/v1/admin/reviews/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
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
    <PageShell>
      <div className="flex flex-col gap-6">
        <AdminNav current="/admin/reviews" />
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Reviews
          </h1>
          <p className="text-sm text-muted-foreground">
            Hide from public profiles or clear flags.
          </p>
        </div>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <ul className="flex flex-col gap-3">
          {rows.length === 0 ? (
            <li className="text-sm text-muted-foreground">No reviews.</li>
          ) : (
            rows.map((r) => (
              <li key={r.id} className="uv-panel flex flex-col gap-2 p-4">
                <p className="font-medium">
                  {r.rating}★ · {r.doctor.displayName ?? r.doctor.slug} ·{" "}
                  {r.patient.name}
                  {r.hidden ? " · hidden" : ""}
                  {r.flagged ? " · flagged" : ""}
                </p>
                {r.comment ? (
                  <p className="text-sm text-muted-foreground">{r.comment}</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="uv-btn-ghost h-9 text-sm"
                    onClick={() => void moderate(r.id, { hidden: !r.hidden })}
                  >
                    {r.hidden ? "Unhide" : "Hide"}
                  </button>
                  <button
                    type="button"
                    className="uv-btn-ghost h-9 text-sm"
                    onClick={() => void moderate(r.id, { flagged: !r.flagged })}
                  >
                    {r.flagged ? "Clear flag" : "Flag"}
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </PageShell>
  );
}
