"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatIstDateTime } from "@/lib/format-ist";

type PrivacyRequest = {
  id: string;
  type: string;
  status: string;
  completedAt: string | null;
  createdAt: string;
};

export function PrivacyClient({
  initialRequests,
}: {
  initialRequests: PrivacyRequest[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);

  async function submit(kind: "export" | "erasure") {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/privacy/${kind}`, { method: "POST" });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        id?: string;
        status?: string;
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "Request failed.");
        return;
      }
      setMessage(
        kind === "export"
          ? "Data export requested. We will process it shortly."
          : "Erasure requested. We will process it per DPDP timelines.",
      );
      if (kind === "erasure") setConfirmErase(false);
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="uv-btn-primary h-10 disabled:opacity-50"
          disabled={pending}
          onClick={() => void submit("export")}
        >
          Request data export
        </button>
        <button
          type="button"
          className="uv-btn-ghost h-10 disabled:opacity-50"
          disabled={pending || confirmErase}
          onClick={() => setConfirmErase(true)}
        >
          Request data erasure
        </button>
      </div>
      {confirmErase ? (
        <div
          role="group"
          aria-labelledby="erase-confirm-title"
          className="uv-panel flex flex-col gap-3 p-4 text-sm"
        >
          <p id="erase-confirm-title" className="font-medium">
            Erase your personal data?
          </p>
          <p className="text-muted-foreground">
            Once processed, your profile, family members and health records are
            removed and can&apos;t be restored. Records we must keep by law are
            retained only as long as required.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="uv-btn-primary h-9 disabled:opacity-50"
              disabled={pending}
              onClick={() => void submit("erasure")}
            >
              {pending ? "Sending…" : "Yes, request erasure"}
            </button>
            <button
              type="button"
              className="uv-btn-ghost h-9"
              disabled={pending}
              onClick={() => setConfirmErase(false)}
              autoFocus
            >
              Keep my data
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-muted-foreground">{message}</p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {initialRequests.length === 0 ? (
          <li className="text-sm text-muted-foreground">No privacy requests yet.</li>
        ) : (
          initialRequests.map((r) => (
            <li key={r.id} className="uv-panel flex flex-col gap-1 p-4 text-sm">
              <p className="flex items-center gap-2 font-medium">
                {r.type === "EXPORT" ? "Data export" : r.type === "ERASURE" ? "Data erasure" : r.type}
                <StatusBadge status={r.status} />
              </p>
              <p className="text-muted-foreground">
                Requested {formatIstDateTime(r.createdAt)}
                {r.completedAt
                  ? ` · completed ${formatIstDateTime(r.completedAt)}`
                  : ""}
              </p>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
