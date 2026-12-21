"use client";

import { useState } from "react";
import { Send } from "lucide-react";

export function SendDigestButton() {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  async function send() {
    setState("busy");
    setMessage(null);
    const res = await fetch("/api/v1/admin/analytics/digest", { method: "POST" }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { message?: string; to?: string } | undefined;
    if (res?.ok) {
      setState("sent");
      setMessage(json?.to ? `Sent to ${json.to}` : "Sent");
    } else {
      setState("error");
      setMessage(json?.message ?? "Could not send the email");
    }
  }
  return (
    <div className="flex items-center gap-2">
      {message ? (
        <span className={state === "error" ? "text-xs text-hue-rose" : "text-xs text-hue-mint"} role="status">
          {message}
        </span>
      ) : null}
      <button type="button" className="uv-btn-ghost h-9 text-sm" disabled={state === "busy"} onClick={send}>
        <Send className="size-4" aria-hidden />
        Send now to me
      </button>
    </div>
  );
}
