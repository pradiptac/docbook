"use client";

import { useEffect, useState } from "react";
import { UserRoundCog } from "lucide-react";

const FLAG = "docbook_impersonating";

type Who = { name: string; email: string };

/**
 * Shown on every page while a platform admin is signed in as someone else.
 * Reads a plain cookie first, so normal visitors never make the extra request.
 */
export function ImpersonationBanner() {
  const [who, setWho] = useState<Who | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!document.cookie.split("; ").some((c) => c === `${FLAG}=1`)) return;
    let alive = true;
    fetch("/api/auth/get-session", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { session?: { impersonatedBy?: string | null }; user?: Who } | null) => {
        if (!alive) return;
        if (data?.session?.impersonatedBy && data.user) {
          setWho({ name: data.user.name, email: data.user.email });
        } else {
          document.cookie = `${FLAG}=; Max-Age=0; Path=/`;
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!who) return null;

  async function stop() {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/docbook/stop-impersonating", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const data = (await res.json().catch(() => null)) as { home?: string } | null;
      window.location.assign(data?.home ?? "/admin/users");
    } catch {
      setBusy(false);
    }
  }

  return (
    <div
      role="status"
      className="sticky top-0 z-[60] flex min-h-10 flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-warning/30 bg-warning-soft px-4 py-2 text-sm text-foreground"
    >
      <UserRoundCog className="size-4 shrink-0 text-warning" aria-hidden />
      <p className="min-w-0">
        Logged in as <span className="font-medium">{who.name}</span>{" "}
        <span className="text-muted-foreground">({who.email})</span>. Changes you make are saved to this account.
      </p>
      <button
        type="button"
        onClick={stop}
        disabled={busy}
        className="db-press inline-flex h-8 items-center rounded-[8px] border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-foreground/[.04] disabled:opacity-60"
      >
        {busy ? "Switching back…" : "Back to admin"}
      </button>
    </div>
  );
}
