"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Phone } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { useCmsText } from "./cms-text";

/** Call-back form for landing pages. Posts to the public leads endpoint. */
export function LeadForm({
  slug,
  sectionId,
  askEmail,
  askCity,
  askMessage,
  submitLabel,
  success,
  defaultCity,
  preview,
}: {
  slug: string;
  sectionId: string;
  askEmail: boolean;
  askCity: boolean;
  askMessage: boolean;
  submitLabel: unknown;
  success: unknown;
  defaultCity?: string;
  preview: boolean;
}) {
  const t = useT();
  const pick = useCmsText();
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) {
      setState("done");
      return;
    }
    const f = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/v1/cms/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pageSlug: slug,
          sectionId,
          name: f.get("name"),
          phone: f.get("phone"),
          email: f.get("email"),
          city: f.get("city"),
          message: f.get("message"),
          website: f.get("website"),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setError(body?.message || t("home.leadError"));
        setState("idle");
        return;
      }
      setState("done");
    } catch {
      setError(t("home.leadError"));
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="inline-flex size-14 items-center justify-center rounded-full bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]">
          <CheckCircle2 className="size-7" aria-hidden />
        </span>
        <p className="max-w-sm text-base font-medium text-[var(--cms-ink)]">{pick(success, "home.leadThanks")}</p>
      </div>
    );
  }

  const input =
    "h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-[15px] text-[var(--cms-ink)] outline-none transition placeholder:text-neutral-400 focus:border-[var(--cms-accent)] focus:ring-4 focus:ring-[var(--cms-accent)]/15";
  const label = "flex flex-col gap-1.5 text-left text-sm font-medium text-[var(--cms-ink)]";
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate={false}>
      <label className={label}>
        {t("home.leadName")}
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" className={input} />
      </label>
      <label className={label}>
        {t("home.leadPhone")}
        <input name="phone" required type="tel" inputMode="tel" pattern="[+0-9][0-9 \-]{6,18}" maxLength={20} autoComplete="tel" className={input} />
      </label>
      {askEmail ? (
        <label className={label}>
          {t("home.leadEmail")}
          <input name="email" type="email" maxLength={254} autoComplete="email" className={input} />
        </label>
      ) : null}
      {askCity ? (
        <label className={label}>
          {t("home.leadCity")}
          <input name="city" maxLength={60} defaultValue={defaultCity} autoComplete="address-level2" className={input} />
        </label>
      ) : null}
      {askMessage ? (
        <label className={`${label} sm:col-span-2`}>
          {t("home.leadMessage")}
          <textarea name="message" rows={3} maxLength={2000} className={`${input} h-auto py-3`} />
        </label>
      ) : null}
      {/* Honeypot: people never see or fill this. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[var(--cms-muted)]">{t("home.leadPrivacy")}</p>
        <button type="submit" disabled={state === "sending"} className="cms-btn cms-btn-primary w-full shrink-0 gap-2 whitespace-nowrap sm:w-auto">
          {state === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Phone className="size-4" aria-hidden />}
          {state === "sending" ? t("home.leadSending") : pick(submitLabel, "home.leadSubmit")}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {error}
        </p>
      ) : null}
    </form>
  );
}
