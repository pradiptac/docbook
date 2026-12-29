"use client";

import { useState } from "react";

export function ReportReviewButton({
  reviewId,
  kind = "doctor",
}: {
  reviewId: string;
  kind?: "doctor" | "clinic";
}) {
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function report() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/reviews/${encodeURIComponent(reviewId)}/report`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind }),
        },
      );
      if (res.status === 401) {
        setError("Sign in to report.");
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Could not report.");
        return;
      }
      setDone(true);
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return <span className="text-xs text-muted-foreground">Reported</span>;
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        className="min-h-8 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        disabled={pending}
        onClick={() => void report()}
      >
        {pending ? "…" : "Report"}
      </button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </span>
  );
}
