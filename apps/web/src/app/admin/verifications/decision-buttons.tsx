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

  const canApprove =
    status === "PENDING" ||
    status === "UNDER_REVIEW" ||
    status === "SUSPENDED";
  const canReject =
    status === "PENDING" ||
    status === "UNDER_REVIEW" ||
    status === "APPROVED";
  const canSuspend = status === "APPROVED" || status === "UNDER_REVIEW";
  const showReason = canReject;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {status === "PENDING" ? (
          <button
            type="button"
            className="uv-btn-secondary h-10 min-h-10 px-3 text-sm max-md:min-h-11"
            disabled={pending}
            onClick={() => void decide("under_review")}
          >
            Claim review
          </button>
        ) : null}
        {canApprove ? (
          <button
            type="button"
            className="uv-btn-primary h-10 min-h-10 px-3 text-sm max-md:min-h-11"
            disabled={pending}
            onClick={() => void decide("approve")}
          >
            Approve
          </button>
        ) : null}
        {canSuspend ? (
          <button
            type="button"
            className="uv-btn-secondary h-10 min-h-10 px-3 text-sm max-md:min-h-11"
            disabled={pending}
            onClick={() => void decide("suspend")}
          >
            Suspend
          </button>
        ) : null}
      </div>
      {showReason ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="uv-field h-10 min-h-10 min-w-[12rem] flex-1 text-sm max-md:min-h-11"
            placeholder="Rejection reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <button
            type="button"
            className="uv-btn-secondary h-10 min-h-10 px-3 text-sm max-md:min-h-11"
            disabled={pending || !reason.trim()}
            onClick={() => void decide("reject")}
          >
            Reject
          </button>
        </div>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
