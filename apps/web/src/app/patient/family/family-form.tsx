"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { istDateKey } from "@/lib/format-ist";
import { DateField } from "@/components/forms/date-field";

export function FamilyForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // formEl.reset() does not clear DateField's own state, so remount it.
  const [resetKey, setResetKey] = useState(0);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    try {
      const res = await fetch("/api/v1/patients/me/family", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName: String(form.get("fullName") ?? ""),
          relationship: String(form.get("relationship") ?? ""),
          dateOfBirth: String(form.get("dateOfBirth") ?? "") || undefined,
          sex: String(form.get("sex") ?? "") || undefined,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Could not add family member.");
        return;
      }
      formEl.reset();
      setResetKey((k) => k + 1);
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="uv-fade-up-delay-2 uv-panel flex flex-col gap-4 p-5"
    >
      <h2 className="font-heading text-lg font-medium">Add family member</h2>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Full name
        <input name="fullName" required className="uv-field" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Relationship
        <select name="relationship" required className="uv-field" defaultValue="CHILD">
          <option value="PARENT">Parent</option>
          <option value="SPOUSE">Spouse</option>
          <option value="CHILD">Child</option>
          <option value="OTHER">Other</option>
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Date of birth (optional)
        <DateField
          key={resetKey}
          name="dateOfBirth"
          min="1900-01-01"
          max={istDateKey()}
          label="Date of birth"
          aria-label="Date of birth"
          clearable
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Girl or boy (optional, for a child&apos;s growth chart)
        <select name="sex" className="uv-field" defaultValue="">
          <option value="">Not set</option>
          <option value="female">Girl</option>
          <option value="male">Boy</option>
        </select>
      </label>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="uv-btn-primary h-10 w-fit" disabled={pending}>
        {pending ? "Saving…" : "Add member"}
      </button>
    </form>
  );
}
