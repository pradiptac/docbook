"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDateTime, getStatusMeta } from "@/lib/status";

type Row = {
  id: string;
  email: string;
  subject: string;
  body: string;
  status: string;
  adminNote: string | null;
  createdAt: string;
};

export function TicketBoard({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function setStatus(id: string, status: string) {
    setError(null);
    const res = await fetch(
      `/api/v1/admin/support-tickets/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Update failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <section className="uv-fade-up-delay flex flex-col gap-3">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {initial.length === 0 ? (
        <p className="text-muted-foreground">No support tickets yet.</p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {initial.map((t) => (
          <li key={t.id} className="uv-panel flex flex-col gap-2 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{t.subject}</p>
              <StatusBadge status={t.status} />
            </div>
            <p className="text-muted-foreground">
              {t.email} · {fmtDateTime(t.createdAt)}
            </p>
            <p className="whitespace-pre-wrap">{t.body}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const).map(
                (s) => (
                  <button
                    key={s}
                    type="button"
                    className="uv-btn-secondary h-8 px-3 text-xs"
                    disabled={pending || t.status === s}
                    onClick={() => void setStatus(t.id, s)}
                  >
                    {getStatusMeta(s).label}
                  </button>
                ),
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
