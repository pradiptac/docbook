"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AtSign, Check, Copy, ExternalLink, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";

type Check = {
  slug: string;
  available: boolean;
  reason: string | null;
  message: string;
  suggestions: string[];
};

function clean(v: string) {
  return v.toLowerCase().replace(/[\s_.]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").slice(0, 40);
}

/**
 * Lets a doctor or clinic pick their public address (like a social page
 * username): live availability, suggestions, and a 30-day change limit.
 */
export function PublicAddressCard({
  kind,
  currentSlug,
  nextChangeAt,
  baseUrl,
}: {
  kind: "doctor" | "clinic";
  currentSlug: string;
  nextChangeAt: string | null;
  baseUrl: string;
}) {
  const router = useRouter();
  const prefix = `${baseUrl.replace(/^https?:\/\//, "")}/${kind}/`;
  const [value, setValue] = useState(currentSlug);
  const [check, setCheck] = useState<Check | null>(null);
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const dialogRef = useDialogKeys(confirming, () => setConfirming(false));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const locked = Boolean(nextChangeAt);
  const changed = value !== currentSlug && value.length > 0;

  useEffect(() => {
    if (!changed || locked) return;
    let alive = true;
    const t = window.setTimeout(async () => {
      setChecking(true);
      try {
        const res = await fetch(`/api/v1/me/public-address?kind=${kind}&slug=${encodeURIComponent(value)}`);
        const json = (await res.json()) as { check?: Check };
        if (alive) setCheck(json.check ?? null);
      } catch {
        if (alive) setCheck(null);
      } finally {
        if (alive) setChecking(false);
      }
    }, 350);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [value, changed, locked, kind]);

  const status = !changed ? null : checking || !check || check.slug !== value ? "checking" : check.available ? "ok" : "bad";

  async function save() {
    setSaving(true);
    setError(null);
    const res = await fetch("/api/v1/me/public-address", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, slug: value }),
    }).catch(() => null);
    setSaving(false);
    setConfirming(false);
    if (!res?.ok) {
      const j = (await res?.json().catch(() => null)) as { message?: string } | null;
      setError(j?.message ?? "Could not change the address.");
      return;
    }
    router.refresh();
  }

  const fullUrl = `${baseUrl}/${kind}/${currentSlug}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
          <AtSign className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold">Public page address</h2>
          <p className="text-sm text-muted-foreground">
            Choose a short, easy address to share with {kind === "doctor" ? "patients" : "patients and doctors"}. Old links keep working.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm ring-1 ring-border">
        <span className="min-w-0 flex-1 truncate font-medium">{fullUrl.replace(/^https?:\/\//, "")}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(fullUrl).catch(() => undefined);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium hover:bg-foreground/[.06]"
        >
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
        <a href={`/${kind}/${currentSlug}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium hover:bg-foreground/[.06]">
          <ExternalLink className="size-3.5" aria-hidden /> View
        </a>
      </div>

      {locked ? (
        <p className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-foreground">
          You changed your address recently. You can change it again on{" "}
          <strong>{new Date(nextChangeAt!).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" })}</strong>.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (status === "ok") setConfirming(true);
          }}
          className="flex flex-col gap-2"
        >
          <label htmlFor={`slug-${kind}`} className="text-sm font-medium">
            New address
          </label>
          <div
            className={cn(
              "flex items-center overflow-hidden rounded-xl border bg-card transition focus-within:ring-4",
              status === "bad" ? "border-destructive/40 focus-within:ring-destructive/15" : status === "ok" ? "border-success/50 focus-within:ring-success/15" : "border-border focus-within:border-brand focus-within:ring-brand/15",
            )}
          >
            <span className="hidden shrink-0 select-none bg-muted px-3 py-2.5 text-sm text-muted-foreground sm:block">{prefix}</span>
            <input
              id={`slug-${kind}`}
              value={value}
              onChange={(e) => {
                setValue(clean(e.target.value));
                setError(null);
              }}
              maxLength={40}
              spellCheck={false}
              autoCapitalize="none"
              autoComplete="off"
              aria-describedby={`slug-${kind}-status`}
              className="h-11 min-w-0 flex-1 px-3 text-sm outline-none"
            />
            <span className="px-3" aria-hidden>
              {status === "checking" ? (
                <Loader2 className="size-4 animate-spin text-muted-foreground" />
              ) : status === "ok" ? (
                <Check className="size-4 text-success" />
              ) : status === "bad" ? (
                <X className="size-4 text-destructive" />
              ) : null}
            </span>
          </div>
          <p id={`slug-${kind}-status`} role="status" className={cn("min-h-5 text-xs", status === "bad" ? "text-destructive" : status === "ok" ? "text-success" : "text-muted-foreground")}>
            {status === "checking"
              ? "Checking…"
              : status && check
                ? check.message
                : "3–40 characters: lowercase letters, numbers and hyphens. You can change it once every 30 days."}
          </p>
          {status === "bad" && check?.suggestions.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Available:</span>
              {check.suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setValue(s)}
                  className="rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand-ink ring-1 ring-brand/20 hover:bg-brand/20"
                >
                  {s}
                </button>
              ))}
            </div>
          ) : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex gap-2">
            <button type="submit" disabled={status !== "ok"} className="uv-btn-primary h-10 w-fit disabled:opacity-50">
              Save address
            </button>
            {changed ? (
              <button type="button" onClick={() => setValue(currentSlug)} className="h-10 rounded-lg px-3 text-sm hover:bg-foreground/[.06]">
                Reset
              </button>
            ) : null}
          </div>
        </form>
      )}

      {confirming ? (
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Confirm new address" className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
          <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-xl">
            <h3 className="text-lg font-semibold">Change your address?</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Your page moves to <strong className="break-all">{prefix}{value}</strong>. Links to the old address will redirect here.
              You can&apos;t change it again for 30 days.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="h-10 rounded-lg px-4 text-sm hover:bg-foreground/[.06]">
                Cancel
              </button>
              <button type="button" onClick={() => void save()} disabled={saving} className="uv-btn-primary h-10 gap-2">
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Change address
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
