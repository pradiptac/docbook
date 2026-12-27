"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

const ALL_ROLES = [
  "PATIENT",
  "DOCTOR",
  "CLINIC_OWNER",
  "CLINIC_STAFF",
  "SUPER_ADMIN",
  "TOURISM_COORDINATOR",
] as const;

export function UserRoleControls({
  userId,
  roles,
}: {
  userId: string;
  roles: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<(typeof ALL_ROLES)[number]>("PATIENT");

  async function mutate(method: "POST" | "DELETE") {
    setError(null);
    const res = await fetch(
      `/api/v1/admin/users/${encodeURIComponent(userId)}/roles`,
      {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Role update failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="uv-field h-10 min-h-10 text-sm max-md:min-h-11"
          value={role}
          onChange={(e) =>
            setRole(e.target.value as (typeof ALL_ROLES)[number])
          }
        >
          {ALL_ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
              {roles.includes(r) ? " ✓" : ""}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="uv-btn-primary h-10 min-h-10 px-3 text-sm max-md:min-h-11"
          disabled={pending}
          onClick={() => void mutate("POST")}
        >
          Add role
        </button>
        <button
          type="button"
          className="uv-btn-secondary h-10 min-h-10 px-3 text-sm max-md:min-h-11"
          disabled={pending}
          onClick={() => void mutate("DELETE")}
        >
          Remove role
        </button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
