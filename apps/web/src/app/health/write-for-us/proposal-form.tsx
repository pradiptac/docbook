"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

export function ProposalForm({ specialities }: { specialities: Array<{ id: string; name: string }> }) {
  const t = useT();
  const [form, setForm] = useState({ name: "", email: "", credentials: "", specialityId: "", title: "", outline: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/articles/proposals", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...form, specialityId: form.specialityId || undefined }),
    }).catch(() => null);
    const json = (res ? await res.json().catch(() => null) : null) as { message?: string } | null;
    setBusy(false);
    if (!res?.ok) {
      setError(json?.message ?? t("qa.sendFailed"));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="db-pop-in flex flex-col items-center gap-3 rounded-3xl border border-success/30 bg-success-soft/60 px-6 py-10 text-center">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <p className="text-lg font-semibold text-foreground">{t("articles.pSentTitle")}</p>
        <p className="max-w-md text-sm text-muted-foreground">{t("articles.pSent")}</p>
        <Link href="/health" className="uv-btn-secondary mt-1 h-10 rounded-xl px-4 text-sm">
          {t("articles.backToLibrary")}
        </Link>
      </div>
    );
  }

  const label = "flex flex-col gap-1.5 text-sm font-medium text-foreground";
  return (
    <form onSubmit={submit} className="uv-panel flex flex-col gap-4 rounded-3xl p-5 sm:p-6" noValidate={false}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          {t("articles.pName")}
          <input className="uv-input h-11 rounded-xl" required minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={set("name")} />
        </label>
        <label className={label}>
          {t("articles.pEmail")}
          <input className="uv-input h-11 rounded-xl" type="email" required maxLength={254} autoComplete="email" value={form.email} onChange={set("email")} />
        </label>
        <label className={label}>
          {t("articles.pCreds")}
          <input className="uv-input h-11 rounded-xl" required minLength={2} maxLength={120} placeholder={t("articles.pCredsPh")} value={form.credentials} onChange={set("credentials")} />
        </label>
        <label className={label}>
          {t("qa.fSpeciality")}
          <select className="uv-input h-11 rounded-xl" value={form.specialityId} onChange={set("specialityId")}>
            <option value="">{t("articles.pAnySpeciality")}</option>
            {specialities.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={label}>
        {t("articles.pWorkingTitle")}
        <input className="uv-input h-11 rounded-xl" required minLength={10} maxLength={140} placeholder={t("articles.pWorkingTitlePh")} value={form.title} onChange={set("title")} />
      </label>
      <label className={label}>
        {t("articles.pOutline")}
        <textarea
          className="uv-input min-h-40 rounded-xl py-2.5 leading-relaxed"
          required
          minLength={50}
          maxLength={3000}
          placeholder={t("articles.pOutlinePh")}
          value={form.outline}
          onChange={set("outline")}
        />
        <span className="text-xs font-normal text-muted-foreground">{t("qa.chars", { n: form.outline.length, max: 3000 })}</span>
      </label>
      <label className="sr-only" aria-hidden>
        Website
        <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
      </label>
      {error ? (
        <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{t("articles.pPrivacy")}</p>
        <button type="submit" disabled={busy} className="uv-btn-primary h-11 gap-2 rounded-xl px-5 text-sm font-semibold">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
          {t("articles.pSend")}
        </button>
      </div>
    </form>
  );
}
