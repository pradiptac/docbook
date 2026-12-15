"use client";

import { useState, startTransition } from "react";

type Association = {
  id: string;
  status: string;
  type: string;
  clinic: { name: string; slug: string };
  branch: { name: string; slug: string };
};

export function DoctorAssociationsPanel({
  initialRows,
}: {
  initialRows: Association[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [clinicSlug, setClinicSlug] = useState("");
  const [branchSlug, setBranchSlug] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function refresh() {
    const res = await fetch("/api/v1/doctors/me/associations");
    if (!res.ok) throw new Error("Could not load associations");
    const json = (await res.json()) as Association[];
    startTransition(() => setRows(json));
  }

  async function requestJoin(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/associations/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clinicSlug,
          branchSlug,
          type: "VISITING",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Request failed");
      setClinicSlug("");
      setBranchSlug("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setPending(false);
    }
  }

  async function act(id: string, action: "accept" | "reject" | "cancel") {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/doctors/me/associations/${id}/${action}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: action === "accept" ? JSON.stringify({}) : undefined,
        },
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

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => void requestJoin(e)}
      >
        <h2 className="text-lg font-medium">Request to join a clinic</h2>
        <label className="flex flex-col gap-1 text-sm">
          Clinic slug
          <input
            required
            className="h-9 rounded-lg border border-border bg-background px-3"
            value={clinicSlug}
            onChange={(e) => setClinicSlug(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Branch slug
          <input
            required
            className="h-9 rounded-lg border border-border bg-background px-3"
            value={branchSlug}
            onChange={(e) => setBranchSlug(e.target.value)}
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-9 w-fit items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          Send request
        </button>
      </form>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Your associations</h2>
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
                  <strong>{row.clinic.name}</strong>
                  {" · "}
                  {row.branch.name} · {row.status} · {row.type}
                </div>
                <div className="flex flex-wrap gap-2">
                  {row.status === "INVITED" ? (
                    <>
                      <button
                        type="button"
                        disabled={pending}
                        className="rounded-lg border border-border px-2 py-1"
                        onClick={() => void act(row.id, "accept")}
                      >
                        Accept invite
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
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
