"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function DoctorSuspendButton({
  id,
  status,
}: {
  id: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const canSuspend = status === "APPROVED" || status === "UNDER_REVIEW";
  if (!canSuspend) return null;

  async function suspend() {
    setError(null);
    const res = await fetch(
      `/api/v1/admin/verifications/doctors/${encodeURIComponent(id)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision: "suspend" }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Suspend failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        className="uv-btn-secondary h-10 px-3 text-sm"
        disabled={pending}
        onClick={() => void suspend()}
      >
        Suspend
      </button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
