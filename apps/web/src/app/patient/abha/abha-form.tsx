"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatIstDateTime } from "@/lib/format-ist";

type AbhaState = {
  abhaNumber: string | null;
  abhaAddress: string | null;
  abhaLinkedAt: string | null;
  abhaVerified: boolean;
};

export function AbhaForm({ initial }: { initial: AbhaState }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sending, setSending] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [abhaNumber, setAbhaNumber] = useState(initial.abhaNumber ?? "");
  const [abhaAddress, setAbhaAddress] = useState(initial.abhaAddress ?? "");

  const busy = sending || pending;

  async function call(
    init: RequestInit,
    failMessage: string,
  ): Promise<boolean> {
    setError(null);
    setSending(true);
    try {
      const res = await fetch("/api/v1/patients/me/abha", init);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? failMessage);
        return false;
      }
      return true;
    } catch {
      setError("Could not reach the server. Please try again.");
      return false;
    } finally {
      setSending(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const ok = await call(
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...(abhaNumber.trim() ? { abhaNumber: abhaNumber.trim() } : {}),
          ...(abhaAddress.trim() ? { abhaAddress: abhaAddress.trim() } : {}),
        }),
      },
      "Could not link ABHA.",
    );
    if (ok) startTransition(() => router.refresh());
  }

  async function unlink() {
    if (busy) return;
    const ok = await call({ method: "DELETE" }, "Could not unlink ABHA.");
    if (!ok) return;
    setConfirmUnlink(false);
    setAbhaNumber("");
    setAbhaAddress("");
    startTransition(() => router.refresh());
  }

  return (
    <section className="uv-fade-up-delay flex flex-col gap-4">
      {initial.abhaLinkedAt ? (
        <p className="text-sm text-muted-foreground">
          Linked {formatIstDateTime(initial.abhaLinkedAt)}
          {initial.abhaVerified ? ", verified (provider)" : ", stored only"}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          No ABHA linked yet. Format: 14-digit number and/or address ending in
          @abdm / @sbx.
        </p>
      )}

      <form onSubmit={(e) => void save(e)} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          ABHA number
          <input
            className="uv-input h-10"
            value={abhaNumber}
            onChange={(e) => setAbhaNumber(e.target.value)}
            placeholder="91-1234-5678-9012"
            inputMode="numeric"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          ABHA address
          <input
            className="uv-input h-10"
            value={abhaAddress}
            onChange={(e) => setAbhaAddress(e.target.value)}
            placeholder="you@abdm"
          />
        </label>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {confirmUnlink ? (
          <div
            role="group"
            aria-label="Confirm unlink"
            className="uv-panel flex flex-col gap-2 p-3 text-sm"
          >
            <p>
              Unlink your ABHA? Your records stay with us, but they won&apos;t be
              shared to your ABHA until you link it again.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="uv-btn-primary h-9 disabled:opacity-50"
                disabled={busy}
                onClick={() => void unlink()}
              >
                {busy ? "Unlinking…" : "Yes, unlink"}
              </button>
              <button
                type="button"
                className="uv-btn-ghost h-9"
                disabled={busy}
                onClick={() => setConfirmUnlink(false)}
              >
                Keep linked
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="uv-btn-primary h-10 disabled:opacity-50"
              disabled={busy}
            >
              {sending ? "Saving…" : "Save ABHA"}
            </button>
            {initial.abhaLinkedAt ? (
              <button
                type="button"
                className="uv-btn-secondary h-10"
                disabled={busy}
                onClick={() => setConfirmUnlink(true)}
              >
                Unlink
              </button>
            ) : null}
          </div>
        )}
      </form>
    </section>
  );
}
