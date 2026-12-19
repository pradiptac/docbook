"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

/** Compact footer sign-up: email, optional product updates for doctors and clinics. Double opt-in by email. */
export function NewsletterSignup() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [productUpdates, setProductUpdates] = useState(false);
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setMessage(null);
    const res = await fetch("/api/v1/newsletter/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, digest: true, productUpdates, website }),
    }).catch(() => null);
    const json = (res ? await res.json().catch(() => null) : null) as { message?: string } | null;
    if (!res?.ok) {
      setState("error");
      setMessage(json?.message ?? t("newsletter.error"));
      return;
    }
    setState("sent");
  }

  if (state === "sent") {
    return (
      <p role="status" className="db-pop-in flex max-w-sm items-start gap-2 rounded-xl bg-success-soft px-3 py-2.5 text-sm text-foreground">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
        {t("newsletter.sent")}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="flex max-w-sm flex-col gap-2" aria-labelledby="newsletter-title">
      <p id="newsletter-title" className="text-sm font-semibold text-foreground">
        {t("newsletter.title")}
      </p>
      <div className="flex items-center gap-1.5 rounded-xl border border-border bg-card p-1 focus-within:border-brand/50 focus-within:ring-2 focus-within:ring-brand/15">
        <Mail className="ml-2 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <label className="min-w-0 flex-1">
          <span className="sr-only">{t("newsletter.emailLabel")}</span>
          <input
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("newsletter.placeholder")}
            className="h-9 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </label>
        <button type="submit" disabled={state === "busy"} className="uv-btn-primary h-9 shrink-0 gap-1.5 rounded-lg px-3.5 text-sm font-semibold">
          {state === "busy" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {t("newsletter.cta")}
        </button>
      </div>
      <label className="sr-only" aria-hidden>
        Website
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <input type="checkbox" checked={productUpdates} onChange={(e) => setProductUpdates(e.target.checked)} className="size-3.5 accent-[var(--db-brand)]" />
        {t("newsletter.providers")}
      </label>
      {message ? (
        <p role="alert" className="text-xs text-destructive">
          {message}
        </p>
      ) : (
        <p className="text-[11px] leading-snug text-muted-foreground">{t("newsletter.privacy")}</p>
      )}
    </form>
  );
}
