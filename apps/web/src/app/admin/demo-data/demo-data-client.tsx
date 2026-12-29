"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { DemoProfileRow } from "@docbook/business-logic";
import { useDemoFlag } from "@/components/admin/demo-flag";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Profile" },
  { id: "email", header: "Email", hiddenByDefault: true },
  { id: "type", header: "Type" },
  { id: "appointments", header: "Appointments", align: "right" },
  { id: "purge", header: "Purge" },
  { id: "actions", header: "Actions", actions: true },
];

type PurgeResult = {
  deletedDoctors: number;
  deletedClinics: number;
  deletedUsers: number;
  skipped: Array<{ kind: string; id: string; name: string; reason: string }>;
};

export function DemoDataClient({ rows }: { rows: DemoProfileRow[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const doctorsFlag = useDemoFlag("doctors");
  const clinicsFlag = useDemoFlag("clinics");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PurgeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const purgeable = rows.filter((r) => r.purgeable);
  const kept = rows.length - purgeable.length;

  async function purge() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/admin/demo-data/purge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirm }),
    });
    const body = (await res.json().catch(() => null)) as
      | (PurgeResult & { message?: string })
      | null;
    setBusy(false);
    if (!res.ok || !body) {
      setError(body?.message ?? "Purge failed.");
      return;
    }
    setResult(body);
    setConfirm("");
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-6">
      <DataList
        listId="admin-demo-data"
        label="Demo profiles"
        columns={COLUMNS}
        rows={rows.map((r) => ({
          id: `${r.kind}:${r.id}`,
          keywords: r.slug,
          cells: {
            name: {
              v: r.name,
              node: (
                <>
                  <Link href={`/admin/${r.kind}/${r.id}`} className="font-medium hover:underline">
                    {r.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {r.email ?? "—"} · /{r.slug}
                  </p>
                </>
              ),
            },
            email: { v: r.email },
            type: { v: r.kind === "doctors" ? "Doctor" : "Clinic" },
            appointments: { v: r.appointments },
            purge: {
              v: r.purgeable ? "Will be deleted" : `Kept: ${r.paidPayments} paid payment(s)`,
              node: r.purgeable ? (
                <span className="text-muted-foreground">Will be deleted</span>
              ) : (
                <span className="font-medium text-amber-700">Kept: {r.paidPayments} paid payment(s)</span>
              ),
            },
            actions: {
              v: null,
              node: (
                <button
                  type="button"
                  className="text-sm font-medium text-brand underline-offset-2 hover:underline"
                  onClick={() => void (r.kind === "doctors" ? doctorsFlag : clinicsFlag).setDemo([r.id], false)}
                >
                  Unmark
                </button>
              ),
            },
          },
        }))}
        empty={<p className="uv-panel p-6 text-sm text-muted-foreground">Nothing is marked as demo data.</p>}
      />

      <div className="uv-panel flex flex-col gap-3 border-destructive/30 p-5">
        <h2 className="text-base font-semibold">Purge demo data</h2>
        <p className="text-sm text-muted-foreground">
          Permanently deletes {purgeable.length} demo profile
          {purgeable.length === 1 ? "" : "s"} with their schedules,
          appointments and reviews, and their login accounts when those
          accounts aren&apos;t used for anything else. Profiles with paid
          payments are kept{kept ? ` (${kept} here)` : ""}. This can&apos;t be
          undone.
        </p>
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (confirm === "PURGE") void purge();
          }}
        >
          <input
            aria-label='Type "PURGE" to confirm'
            placeholder='Type "PURGE" to confirm'
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="uv-field h-10 w-56 text-sm"
          />
          <button
            type="submit"
            disabled={busy || confirm !== "PURGE" || purgeable.length === 0}
            className="uv-btn-danger h-10 px-4 font-semibold disabled:opacity-40"
          >
            {busy ? "Purging…" : "Purge demo data"}
          </button>
        </form>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {result ? (
          <p className="text-sm" role="status">
            Deleted {result.deletedDoctors} doctor(s), {result.deletedClinics}{" "}
            clinic(s) and {result.deletedUsers} account(s).
            {result.skipped.length
              ? ` Kept ${result.skipped.length} with payments.`
              : ""}
          </p>
        ) : null}
      </div>
    </div>
  );
}
