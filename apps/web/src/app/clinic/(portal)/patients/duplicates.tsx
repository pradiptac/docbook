"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GitMerge } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";

type Side = { key: string; name: string; visits: number };

/** Owner-only: same person registered twice. Merging only links records; nothing is deleted. */
export function DuplicateSuggestions({ items }: { items: { a: Side; b: Side }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function merge(a: Side, b: Side) {
    const ok = await confirm({
      title: "Merge these patient records?",
      description: `"${b.name}" (${b.visits} ${b.visits === 1 ? "visit" : "visits"}) will be treated as the same person as "${a.name}". You can undo this later.`,
      confirmLabel: "Merge records",
    });
    if (!ok) return;
    setBusy(b.key);
    setError(null);
    const res = await fetch("/api/v1/clinics/me/registry/link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ primaryKey: a.key, aliasKey: b.key }),
    }).catch(() => null);
    setBusy(null);
    if (!res?.ok) {
      const out = res ? await res.json().catch(() => ({})) : {};
      setError(out.message ?? "Could not merge.");
      return;
    }
    router.refresh();
  }

  return (
    <section className="uv-panel flex flex-col gap-2 border-brand/25 bg-brand-soft/40 p-4">
      {confirmDialog}
      <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
        <GitMerge className="size-4 text-brand" aria-hidden /> Possible duplicates
      </h2>
      <p className="text-xs text-muted-foreground">Same name with the same phone or date of birth. Merging keeps every visit and can be undone.</p>
      <ul className="flex flex-col gap-1.5">
        {items.map(({ a, b }) => (
          <li key={`${a.key}|${b.key}`} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="min-w-0 flex-1">
              <b>{a.name}</b> <span className="text-muted-foreground">({a.visits} {a.visits === 1 ? "visit" : "visits"})</span> and <b>{b.name}</b>{" "}
              <span className="text-muted-foreground">({b.visits} {b.visits === 1 ? "visit" : "visits"})</span>
            </span>
            <button type="button" disabled={busy === b.key} onClick={() => void merge(a, b)} className="uv-btn-secondary h-8 px-3 text-xs">
              Merge
            </button>
          </li>
        ))}
      </ul>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
