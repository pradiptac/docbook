"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function WaitlistForm() {
  const router = useRouter();
  const [doctorSlug, setDoctorSlug] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ doctorSlug, preferredDate }),
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!res.ok) {
        setError(body?.message ?? "Could not join waitlist.");
        return;
      }
      setDoctorSlug("");
      setPreferredDate("");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Doctor slug
        <input
          className="uv-input h-10"
          value={doctorSlug}
          onChange={(e) => setDoctorSlug(e.target.value)}
          required
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Preferred date (IST)
        <input
          className="uv-input h-10"
          type="date"
          value={preferredDate}
          onChange={(e) => setPreferredDate(e.target.value)}
          required
        />
      </label>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        className="uv-btn-primary h-10 w-fit"
        disabled={pending}
      >
        {pending ? "Joining…" : "Join waitlist"}
      </button>
    </form>
  );
}
