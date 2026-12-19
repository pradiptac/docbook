"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Globe, Loader2, Plus, X } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

export type EmbedSettings = {
  kind: "doctor" | "clinic";
  slug: string;
  approved: boolean;
  domains: string[];
  frameAncestors: string;
  previewPath: string;
  snippet: string;
};

/** Owner: the booking widget snippet and the sites allowed to show it. */
export function EmbedSettingsPanel({ initial }: { initial: EmbedSettings }) {
  const t = useT();
  const [s, setS] = useState(initial);
  const [domains, setDomains] = useState(initial.domains);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function add() {
    const d = draft.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!d) return;
    if (!/^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d)) {
      setMsg({ ok: false, text: t("labs.embedBadDomain") });
      return;
    }
    if (!domains.includes(d)) setDomains([...domains, d].slice(0, 20));
    setDraft("");
    setMsg(null);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="uv-panel flex flex-col gap-3 p-4" aria-labelledby="snippet">
        <h2 id="snippet" className="text-base font-semibold">
          {t("labs.embedSnippet")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("labs.embedSnippetHint")}</p>
        {!s.approved ? <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm">{t("labs.embedNotApproved")}</p> : null}
        <pre className="overflow-x-auto rounded-xl bg-muted p-3 text-xs leading-relaxed">
          <code>{s.snippet}</code>
        </pre>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="uv-btn-secondary h-9 px-3 text-sm"
            onClick={() => void navigator.clipboard?.writeText(s.snippet).then(() => setCopied(true))}
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? t("labs.copied") : t("labs.copySnippet")}
          </button>
          <a href={s.previewPath} target="_blank" rel="noreferrer" className="uv-btn-ghost h-9 px-3 text-sm">
            <ExternalLink className="size-4" aria-hidden />
            {t("labs.embedPreview")}
          </a>
        </div>
      </section>

      <form
        className="uv-panel flex flex-col gap-3 p-4"
        aria-labelledby="domains"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setMsg(null);
          const res = await fetch(`/api/v1/me/embed?kind=${s.kind}`, {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ domains }),
          }).catch(() => null);
          const body = (await res?.json().catch(() => null)) as (EmbedSettings & { message?: string }) | null;
          setBusy(false);
          if (!res?.ok || !body?.snippet) return setMsg({ ok: false, text: body?.message ?? t("labs.errGeneric") });
          setS(body);
          setDomains(body.domains);
          setMsg({ ok: true, text: t("labs.saved") });
        }}
      >
        <h2 id="domains" className="text-base font-semibold">
          {t("labs.embedDomains")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("labs.embedDomainsHint")}</p>
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder="myclinic.in"
            aria-label={t("labs.embedAddDomain")}
            className="uv-input h-10 min-w-0 flex-1 font-mono text-sm"
          />
          <button type="button" onClick={add} className="uv-btn-secondary h-10 px-3 text-sm">
            <Plus className="size-4" aria-hidden />
            {t("labs.embedAddDomain")}
          </button>
        </div>
        {domains.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {domains.map((d) => (
              <li key={d} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card pl-3 pr-1 font-mono text-xs">
                <Globe className="size-3.5 text-brand" aria-hidden />
                {d}
                <button type="button" onClick={() => setDomains(domains.filter((x) => x !== d))} className="inline-flex size-6 items-center justify-center rounded-full hover:bg-muted" aria-label={t("labs.embedRemove", { domain: d })}>
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("labs.embedNoDomains")}</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="uv-btn-primary h-10 disabled:opacity-60">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {t("labs.save")}
          </button>
          {msg ? (
            <p role="status" className={`text-sm ${msg.ok ? "text-brand" : "text-destructive"}`}>
              {msg.text}
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
}
