"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function GrantPlanForm({ planCodes }: { planCodes: string[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [ownerKind, setOwnerKind] = useState<"doctor" | "clinic">("doctor");
  const [ownerId, setOwnerId] = useState("");
  const [planCode, setPlanCode] = useState(planCodes[0] ?? "");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function grant() {
    setError(null);
    setMessage(null);
    const res = await fetch("/api/v1/admin/subscriptions/grant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ownerKind, ownerId, planCode }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Grant failed.");
      return;
    }
    setMessage("Plan granted.");
    setOwnerId("");
    startTransition(() => router.refresh());
  }

  return (
    <section className="uv-fade-up-delay uv-panel flex flex-col gap-3 p-5">
      <h2 className="font-heading text-lg font-medium">Complimentary grant</h2>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Owner kind
          <select
            className="uv-field h-10"
            value={ownerKind}
            onChange={(e) =>
              setOwnerKind(e.target.value as "doctor" | "clinic")
            }
          >
            <option value="doctor">Doctor</option>
            <option value="clinic">Clinic</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Owner id
          <input
            className="uv-field h-10 min-w-[16rem]"
            value={ownerId}
            onChange={(e) => setOwnerId(e.target.value)}
            placeholder="doctorProfileId or clinicId"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Plan code
          <select
            className="uv-field h-10"
            value={planCode}
            onChange={(e) => setPlanCode(e.target.value)}
          >
            {planCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="uv-btn-primary mt-auto h-10"
          disabled={pending || !ownerId.trim() || !planCode}
          onClick={() => void grant()}
        >
          Grant
        </button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
    </section>
  );
}
