"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type AbhaState = {
  abhaNumber: string | null;
  abhaAddress: string | null;
  abhaLinkedAt: string | null;
  abhaVerified: boolean;
};

export function AbhaForm({ initial }: { initial: AbhaState }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [abhaNumber, setAbhaNumber] = useState(initial.abhaNumber ?? "");
  const [abhaAddress, setAbhaAddress] = useState(initial.abhaAddress ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/patients/me/abha", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...(abhaNumber.trim() ? { abhaNumber: abhaNumber.trim() } : {}),
        ...(abhaAddress.trim() ? { abhaAddress: abhaAddress.trim() } : {}),
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Could not link ABHA.");
      return;
    }
    startTransition(() => router.refresh());
  }

  async function unlink() {
    setError(null);
    const res = await fetch("/api/v1/patients/me/abha", { method: "DELETE" });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Could not unlink ABHA.");
      return;
    }
    setAbhaNumber("");
    setAbhaAddress("");
    startTransition(() => router.refresh());
  }

  return (
    <section className="uv-fade-up-delay flex flex-col gap-4">
      {initial.abhaLinkedAt ? (
        <p className="text-sm text-muted-foreground">
          Linked {new Date(initial.abhaLinkedAt).toLocaleString("en-IN")}
          {initial.abhaVerified ? " · verified (provider)" : " · stored only"}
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
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className="uv-btn-primary h-10"
            disabled={pending}
          >
            Save ABHA
          </button>
          {initial.abhaLinkedAt ? (
            <button
              type="button"
              className="uv-btn-secondary h-10"
              disabled={pending}
              onClick={() => void unlink()}
            >
              Unlink
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
