"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "code", header: "Code" },
  { id: "status", header: "Status" },
  { id: "actions", header: "Actions", actions: true },
];

type Counter = {
  id: string;
  name: string;
  code: string;
  branchId: string | null;
  active: boolean;
};

export function CountersClient({
  initialCounters,
}: {
  initialCounters: Counter[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createCounter(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/clinics/me/opd-counters", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, code }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Could not create counter");
      setName("");
      setCode("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create counter");
    } finally {
      setPending(false);
    }
  }

  async function toggleActive(id: string, active: boolean) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/clinics/me/opd-counters/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ active }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? "Update failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => void createCounter(e)}
      >
        <h2 className="font-heading text-lg font-medium">New OPD counter</h2>
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input
            required
            className="uv-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Code
          <input
            required
            className="uv-field"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className="uv-btn-primary h-10 w-fit disabled:opacity-50"
          disabled={pending}
        >
          {pending ? "Saving…" : "Create counter"}
        </button>
      </form>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <DataList
        listId="clinic-opd-counters"
        label="OPD counters"
        columns={COLUMNS}
        rows={initialCounters.map((c) => ({
          id: c.id,
          cells: {
            name: { v: c.name, node: <span className="font-medium">{c.name}</span> },
            code: { v: c.code },
            status: { v: c.active ? "Active" : "Inactive" },
            actions: {
              v: null,
              node: (
                <button
                  type="button"
                  className="uv-btn-ghost h-9 disabled:opacity-50"
                  disabled={pending}
                  onClick={() => void toggleActive(c.id, !c.active)}
                >
                  {c.active ? "Deactivate" : "Activate"}
                </button>
              ),
            },
          },
        }))}
        empty={
          <EmptyState art="clinic"
            icon={<LayoutGrid aria-hidden />}
            title="No OPD counters yet"
            description="Create a counter above to run a token queue at your front desk."
          />
        }
      />
    </div>
  );
}
