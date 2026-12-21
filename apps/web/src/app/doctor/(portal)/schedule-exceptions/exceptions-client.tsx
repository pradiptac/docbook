"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateKey } from "@/lib/format-ist";
import { DateField } from "@/components/forms/date-field";

type Exception = {
  id: string;
  date: string;
  isClosed: boolean;
  reason: string | null;
};

export function ExceptionsClient({
  initialExceptions,
}: {
  initialExceptions: Exception[];
}) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addException(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/schedule-exceptions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          date,
          isClosed: true,
          reason: reason.trim() || null,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Could not save exception");
      setDate("");
      setReason("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save exception");
    } finally {
      setPending(false);
    }
  }

  async function removeException(id: string) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/doctors/me/schedule-exceptions/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Could not delete exception");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete exception");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-3" onSubmit={(e) => void addException(e)}>
        <h2 className="font-heading text-lg font-medium">Block a day</h2>
        <label className="flex flex-col gap-1 text-sm">
          Date
          <DateField required value={date} onChange={setDate} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Reason (optional)
          <input
            className="uv-field"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Holiday / leave"
          />
        </label>
        <button
          type="submit"
          className="uv-btn-primary h-10 w-fit disabled:opacity-50"
          disabled={pending}
        >
          {pending ? "Saving…" : "Add closed day"}
        </button>
      </form>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {initialExceptions.length === 0 ? (
          <li className="text-sm text-muted-foreground">No blocked days.</li>
        ) : (
          initialExceptions.map((ex) => (
            <li
              key={ex.id}
              className="uv-panel flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
            >
              <div>
                <p className="font-medium">{formatDateKey(ex.date)}</p>
                <p className="text-muted-foreground">
                  {ex.isClosed ? "Closed" : "Partial"}
                  {ex.reason ? ` · ${ex.reason}` : ""}
                </p>
              </div>
              <button
                type="button"
                className="uv-btn-ghost h-9 disabled:opacity-50"
                disabled={pending}
                onClick={() => void removeException(ex.id)}
              >
                Remove
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
