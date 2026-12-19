"use client";

import { useState } from "react";
import { Loader2, MessageSquareText } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

/** "Send me the app": text the Android download link to a mobile number. */
export function AppLinkSmsForm() {
  const t = useT();
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/v1/app-link/sms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone: phone.trim() }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (res?.ok) {
      setMsg({ ok: true, text: t("offers.appSmsSent") });
      setPhone("");
      return;
    }
    setMsg({
      ok: false,
      text:
        res?.status === 429
          ? t("offers.appSmsLimit")
          : body?.code === "VALIDATION_ERROR"
            ? t("offers.appSmsInvalid")
            : t("offers.errGeneric"),
    });
  }

  return (
    <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-1.5">
      <label htmlFor="app-sms-phone" className="text-sm font-medium text-[var(--cms-ink)]">
        {t("offers.appSmsLabel")}
      </label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--cms-muted)]">+91</span>
          <input
            id="app-sms-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={14}
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ""))}
            placeholder={t("offers.appSmsPlaceholder")}
            className="h-11 w-full rounded-full border border-black/10 bg-white pl-12 pr-4 text-sm text-[#10201d] shadow-sm outline-none placeholder:text-[#6b7b78] focus-visible:ring-2 focus-visible:ring-[var(--cms-accent)]"
          />
        </div>
        <button
          type="submit"
          disabled={busy || phone.replace(/\D/g, "").length < 10}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--cms-accent)] px-5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MessageSquareText className="size-4" aria-hidden />}
          {t("offers.appSmsCta")}
        </button>
      </div>
      <p role={msg ? (msg.ok ? "status" : "alert") : undefined} className={`min-h-5 text-xs ${msg ? (msg.ok ? "text-[#0d6b5f]" : "text-[#b42318]") : "text-[var(--cms-muted)]"}`}>
        {msg ? msg.text : t("offers.appSmsHint")}
      </p>
    </form>
  );
}
