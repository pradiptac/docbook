"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Kind = "doctors" | "clinics";

export function VerificationDecisionButtons({
  kind,
  id,
  status,
}: {
  kind: Kind;
  id: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  async function decide(
    decision: "approve" | "reject" | "suspend" | "under_review",
  ) {
    setError(null);
    const res = await fetch(
      `/api/v1/admin/verifications/${kind}/${encodeURIComponent(id)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          decision,
          ...(decision === "reject" ? { rejectionReason: reason || undefined } : {}),
        }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Decision failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {status === "PENDING" ? (
          <button
            type="button"
            className="uv-btn-secondary h-9 px-3 text-xs"
            disabled={pending}
            onClick={() => void decide("under_review")}
          >
            Claim review
          </button>
        ) : null}
        <button
          type="button"
          className="uv-btn-primary h-9 px-3 text-xs"
          disabled={pending}
          onClick={() => void decide("approve")}
        >
          Approve
        </button>
        <button
          type="button"
          className="uv-btn-secondary h-9 px-3 text-xs"
          disabled={pending}
          onClick={() => void decide("suspend")}
        >
          Suspend
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="uv-field h-9 min-w-[12rem] flex-1 text-sm"
          placeholder="Rejection reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <button
          type="button"
          className="uv-btn-secondary h-9 px-3 text-xs"
          disabled={pending || !reason.trim()}
          onClick={() => void decide("reject")}
        >
          Reject
        </button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
