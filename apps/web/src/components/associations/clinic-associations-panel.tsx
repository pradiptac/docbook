"use client";

import { useState, startTransition } from "react";

type Branch = { id: string; name: string; slug: string };
type Association = {
  id: string;
  status: string;
  type: string;
  message: string | null;
  inviteToken?: string;
  doctor: { slug: string; displayName: string | null };
  branch: { name: string; slug: string };
};

export function ClinicAssociationsPanel({
  branches,
  initialRows,
}: {
  branches: Branch[];
  initialRows: Association[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [doctorSlug, setDoctorSlug] = useState("");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [lastToken, setLastToken] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/v1/clinics/me/associations");
    if (!res.ok) throw new Error("Could not load associations");
    const json = (await res.json()) as Association[];
    startTransition(() => setRows(json));
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setLastToken(null);
    try {
      const res = await fetch("/api/v1/clinics/me/associations/invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          doctorSlug,
          clinicBranchId: branchId,
          type: "VISITING",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Invite failed");
      if (json.inviteToken) setLastToken(json.inviteToken);
      setDoctorSlug("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setPending(false);
    }
  }

  async function act(
    id: string,
    action: "accept" | "reject" | "cancel" | "end",
  ) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/clinics/me/associations/${id}/${action}`,
        { method: "POST" },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Action failed");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setPending(false);
    }
  }

  async function saveClinicSchedule(associationId: string) {
    setPending(true);
    setError(null);
    try {
      const weeklyAvailability = [1, 2, 3, 4, 5].map((day) => ({
        day,
        start: "09:00",
        end: "17:00",
      }));
      const res = await fetch(
        `/api/v1/clinics/me/associations/${encodeURIComponent(associationId)}/schedule`,
        {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            weeklyAvailability,
            slotDurationMin: 30,
            timezone: "Asia/Kolkata",
            isActive: true,
          }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Schedule save failed");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Schedule save failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-3" onSubmit={(e) => void invite(e)}>
        <h2 className="text-lg font-medium">Invite doctor</h2>
        <label className="flex flex-col gap-1 text-sm">
          Doctor slug
          <input
            required
            className="uv-field"
            value={doctorSlug}
            onChange={(e) => setDoctorSlug(e.target.value)}
            placeholder="dr-amira-hassan"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Branch
          <select
            className="uv-field"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={pending || !branchId}
          className="uv-btn-primary w-fit disabled:opacity-50"
        >
          Send invite
        </button>
        {lastToken ? (
          <p className="text-xs break-all text-muted-foreground">
            Invite token (share with doctor for deep-link accept): {lastToken}
          </p>
        ) : null}
      </form>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Associations</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">None yet.</p>
        ) : (
          <ul className="flex flex-col gap-3 text-sm">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-col gap-2 border-t border-border pt-3"
              >
                <div>
                  <strong>{row.doctor.displayName ?? row.doctor.slug}</strong>
                  {", "}
                  {row.branch.name}, {row.status}, {row.type}
                </div>
                <div className="flex flex-wrap gap-2">
                  {row.status === "REQUESTED" ? (
                    <>
                      <button
                        type="button"
                        disabled={pending}
                        className="rounded-lg border border-border px-2 py-1"
                        onClick={() => void act(row.id, "accept")}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        className="rounded-lg border border-border px-2 py-1"
                        onClick={() => void act(row.id, "reject")}
                      >
                        Reject
                      </button>
                    </>
                  ) : null}
                  {row.status === "INVITED" || row.status === "REQUESTED" ? (
                    <button
                      type="button"
                      disabled={pending}
                      className="rounded-lg border border-border px-2 py-1"
                      onClick={() => void act(row.id, "cancel")}
                    >
                      Cancel
                    </button>
                  ) : null}
                  {row.status === "ACTIVE" ? (
                    <>
                      <button
                        type="button"
                        disabled={pending}
                        className="rounded-lg border border-border px-2 py-1"
                        onClick={() => void act(row.id, "end")}
                      >
                        End
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        className="rounded-lg border border-border px-2 py-1"
                        onClick={() => void saveClinicSchedule(row.id)}
                      >
                        Set Mon–Fri 09:00–17:00 schedule
                      </button>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
