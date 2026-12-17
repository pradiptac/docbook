"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
      router.refresh();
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
          disabled={pending}
          onClick={() => void submit("erasure")}
        >
          Request data erasure
        </button>
      </div>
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
              <p className="font-medium">
                {r.type} · {r.status}
              </p>
              <p className="text-muted-foreground">
                Requested {new Date(r.createdAt).toLocaleString("en-IN")}
                {r.completedAt
                  ? ` · completed ${new Date(r.completedAt).toLocaleString("en-IN")}`
                  : ""}
              </p>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
