"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { formatDateTime } from "@/lib/format-ist";

type Overview = {
  enabled: boolean;
  queues: Array<{
    name: string;
    available: boolean;
    counts: Record<string, number> | null;
  }>;
};

type JobRow = {
  id: string | undefined;
  name: string;
  attemptsMade: number;
  failedReason: string | null;
  timestamp: number;
};

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Job" },
  { id: "id", header: "ID" },
  { id: "added", header: "Added" },
  { id: "attempts", header: "Attempts", align: "right" },
  { id: "reason", header: "Why it failed" },
  { id: "actions", header: "Actions", actions: true },
];

export function AdminJobsClient() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [selected, setSelected] = useState<string>("hold-expiry");
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(async () => {
    setError(null);
    const ov = await fetch("/api/v1/admin/jobs");
    if (!ov.ok) {
      setError("Could not load queue overview.");
      return;
    }
    const data = (await ov.json()) as Overview;
    setOverview(data);
    const q = selected || data.queues[0]?.name || "hold-expiry";
    setSelected(q);
    if (!data.enabled) {
      setJobs([]);
      return;
    }
    const res = await fetch(
      `/api/v1/admin/jobs/${encodeURIComponent(q)}?state=failed`,
    );
    if (res.ok) {
      const body = (await res.json()) as { results: JobRow[] };
      setJobs(body.results);
    }
  }, [selected]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  async function retry(jobId: string) {
    setError(null);
    const res = await fetch(
      `/api/v1/admin/jobs/${encodeURIComponent(selected)}/${encodeURIComponent(jobId)}/retry`,
      { method: "POST" },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Retry failed.");
      return;
    }
    await load();
  }

  async function clean(status: "completed" | "failed") {
    setError(null);
    const res = await fetch(
      `/api/v1/admin/jobs/${encodeURIComponent(selected)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "clean", status }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Clean failed.");
      return;
    }
    await load();
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          Job queues
        </h1>
        <p className="text-sm text-muted-foreground">
          BullMQ hold-expiry and email-retry — view failed jobs, retry, or
          clean.
        </p>
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {overview && !overview.enabled ? (
        <p className="text-sm text-muted-foreground">
          REDIS_URL is not set — queues are offline.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {overview?.queues.map((q) => (
          <button
            key={q.name}
            type="button"
            className={
              selected === q.name ? "uv-btn-primary h-10" : "uv-btn-ghost h-10"
            }
            onClick={() => setSelected(q.name)}
          >
            {q.name}
            {q.counts ? `, fail ${q.counts.failed ?? 0}` : ""}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="uv-btn-ghost h-9 text-sm"
          disabled={pending}
          onClick={() => void load()}
        >
          Refresh
        </button>
        <button
          type="button"
          className="uv-btn-ghost h-9 text-sm"
          onClick={() => void clean("completed")}
        >
          Clean completed
        </button>
        <button
          type="button"
          className="uv-btn-ghost h-9 text-sm"
          onClick={() => void clean("failed")}
        >
          Clean failed
        </button>
      </div>
      <DataList
        listId="admin-failed-jobs"
        label="Failed jobs"
        columns={COLUMNS}
        rows={jobs.map((job, i) => {
          const retryButton = job.id ? (
            <button
              type="button"
              className="uv-btn-ghost h-9 w-fit text-sm"
              onClick={() => void retry(job.id!)}
            >
              Retry
            </button>
          ) : null;
          return {
            id: job.id ?? `job-${i}`,
            cells: {
              name: { v: job.name },
              id: { v: job.id },
              added: { v: formatDateTime(new Date(job.timestamp)), sort: job.timestamp },
              attempts: { v: job.attemptsMade },
              reason: { v: job.failedReason, node: job.failedReason ? <span className="break-words">{job.failedReason}</span> : null },
              actions: { v: null, node: retryButton },
            },
            card: (
              <div className="uv-panel flex flex-col gap-2 p-4">
                <p className="font-medium">
                  {job.name}, {job.id}
                </p>
                <p className="text-xs break-words text-muted-foreground">
                  attempts {job.attemptsMade}
                  {job.failedReason ? `, ${job.failedReason}` : ""}
                </p>
                {retryButton}
              </div>
            ),
          };
        })}
        empty={<p className="text-sm text-muted-foreground">No failed jobs.</p>}
      />
    </div>
  );
}
