"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";

/** Sends the sitemap to IndexNow and says how it went. */
export function IndexNowButton() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setMsg(null);
            const res = await fetch("/api/v1/admin/seo/indexnow", { method: "POST" });
            const body = (await res.json().catch(() => ({}))) as { submitted?: number; message?: string; status?: number };
            setMsg(res.ok ? `Sent ${body.submitted ?? 0} pages` : body.message ?? `IndexNow answered ${body.status ?? res.status}`);
          })
        }
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-hue-teal-soft px-3 text-xs font-medium text-hue-teal hover:brightness-95 disabled:opacity-60"
      >
        <Send className="size-3.5" aria-hidden />
        {pending ? "Sending…" : "Send pages to IndexNow"}
      </button>
      {msg ? <span role="status" className="max-w-60 text-xs text-muted-foreground">{msg}</span> : null}
    </span>
  );
}
