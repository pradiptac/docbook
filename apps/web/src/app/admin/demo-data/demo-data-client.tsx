"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { DemoProfileRow } from "@docbook/business-logic";
import { useDemoFlag } from "@/components/admin/demo-flag";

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
      <div className="uv-panel overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            Nothing is marked as demo data.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-[13px] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Profile</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Appointments</th>
                <th className="px-4 py-3 font-medium">Purge</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.kind}:${r.id}`} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/${r.kind}/${r.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {r.email ?? "—"} · /{r.slug}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {r.kind === "doctors" ? "Doctor" : "Clinic"}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{r.appointments}</td>
                  <td className="px-4 py-3">
                    {r.purgeable ? (
                      <span className="text-muted-foreground">Will be deleted</span>
                    ) : (
                      <span className="font-medium text-amber-700">
                        Kept: {r.paidPayments} paid payment(s)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      className="text-sm font-medium text-brand underline-offset-2 hover:underline"
                      onClick={() =>
                        void (r.kind === "doctors" ? doctorsFlag : clinicsFlag).setDemo(
                          [r.id],
                          false,
                        )
                      }
                    >
                      Unmark
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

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
            className="h-10 rounded-[10px] bg-destructive px-4 text-sm font-semibold text-white disabled:opacity-40"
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
