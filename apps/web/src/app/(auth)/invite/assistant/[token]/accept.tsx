"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";

export function AcceptInvite({ token, doctorName }: { token: string; doctorName: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/assistant-invitations/accept", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setBusy(false);
      setError(body.message ?? "Could not accept the invitation. Try again.");
      return;
    }
    router.replace("/doctor/appointments");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      {error ? (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <button type="button" onClick={() => void accept()} disabled={busy} className="uv-btn-primary h-11 gap-2 disabled:opacity-60">
        <Check className="size-4" aria-hidden />
        {busy ? "Joining…" : `Join ${doctorName}'s practice`}
      </button>
    </div>
  );
}
