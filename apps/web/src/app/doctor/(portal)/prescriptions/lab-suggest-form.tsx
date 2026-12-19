"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, FlaskConical, Loader2 } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { rupees } from "@/components/labs/lab-ui";

type Lab = { id: string; name: string; tests: { id: string; name: string; kind: string; pricePaise: number }[] };
type Sent = { id: string; patient: string; lab: string; tests: string[]; note: string | null; booked: boolean; createdAt: string };

/** Doctor: suggest tests from one partner lab after a visit; the patient gets a one-tap booking link. */
export function LabSuggestForm({ visits }: { visits: { id: string; label: string }[] }) {
  const t = useT();
  const [labs, setLabs] = useState<Lab[] | null>(null);
  const [sent, setSent] = useState<Sent[]>([]);
  const [visit, setVisit] = useState(visits[0]?.id ?? "");
  const [labId, setLabId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [filter, setFilter] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; href?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void Promise.all([
      fetch("/api/v1/me/lab-suggestions/labs").then((r) => (r.ok ? (r.json() as Promise<Lab[]>) : [])),
      fetch("/api/v1/me/lab-suggestions").then((r) => (r.ok ? (r.json() as Promise<Sent[]>) : [])),
    ]).then(([l, s]) => {
      setLabs(l);
      setLabId(l[0]?.id ?? "");
      setSent(s);
    });
  }, []);

  const lab = labs?.find((l) => l.id === labId) ?? null;
  const shown = useMemo(() => (lab ? lab.tests.filter((x) => x.name.toLowerCase().includes(filter.trim().toLowerCase())) : []), [lab, filter]);

  if (!visits.length) return <p className="text-sm text-muted-foreground">{t("labs.suggestNoVisits")}</p>;
  if (labs === null) return <div className="db-shimmer h-32 rounded-2xl" aria-hidden />;
  if (!labs.length) return <p className="text-sm text-muted-foreground">{t("labs.suggestNoLabs")}</p>;

  return (
    <div className="flex flex-col gap-4">
      <form
        className="uv-panel flex flex-col gap-3 p-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!picked.length) return setMsg({ ok: false, text: t("labs.suggestPickTests") });
          setBusy(true);
          setMsg(null);
          const res = await fetch("/api/v1/me/lab-suggestions", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ appointmentId: visit, testIds: picked, note: note.trim() || null }),
          }).catch(() => null);
          const body = (await res?.json().catch(() => null)) as { href?: string; message?: string } | null;
          setBusy(false);
          if (!res?.ok || !body?.href) return setMsg({ ok: false, text: body?.message ?? t("labs.errGeneric") });
          setMsg({ ok: true, text: t("labs.suggestSent"), href: `${window.location.origin}${body.href}` });
          setPicked([]);
          setNote("");
          const list = await fetch("/api/v1/me/lab-suggestions").then((r) => (r.ok ? (r.json() as Promise<Sent[]>) : sent));
          setSent(list);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("labs.suggestVisit")}</span>
            <select value={visit} onChange={(e) => setVisit(e.target.value)} className="uv-input h-10">
              {visits.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{t("labs.suggestLab")}</span>
            <select
              value={labId}
              onChange={(e) => {
                setLabId(e.target.value);
                setPicked([]);
              }}
              className="uv-input h-10"
            >
              {labs.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{t("labs.suggestTests")}</legend>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("labs.suggestFilter")} className="uv-input h-9 max-w-sm text-sm" aria-label={t("labs.suggestFilter")} />
          <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
            {shown.map((x) => {
              const on = picked.includes(x.id);
              return (
                <label key={x.id} className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring ${on ? "border-brand bg-brand-soft text-brand-ink" : "border-border"}`}>
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => setPicked((p) => (on ? p.filter((i) => i !== x.id) : [...p, x.id].slice(0, 30)))} />
                  {on ? <Check className="size-3.5" aria-hidden /> : null}
                  {x.name}
                  <span className="text-xs text-muted-foreground tabular-nums">{rupees(x.pricePaise)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{t("labs.suggestNote")}</span>
          <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder={t("labs.suggestNoteHint")} className="uv-input h-10" />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="uv-btn-primary h-10 disabled:opacity-60">
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FlaskConical className="size-4" aria-hidden />}
            {t("labs.suggestSend", { n: picked.length })}
          </button>
          {msg ? (
            <p role="status" className={`text-sm ${msg.ok ? "text-brand" : "text-destructive"}`}>
              {msg.text}
            </p>
          ) : null}
          {msg?.href ? (
            <button
              type="button"
              className="uv-btn-ghost h-9 px-3 text-sm"
              onClick={() => {
                void navigator.clipboard?.writeText(msg.href!).then(() => setCopied(true));
              }}
            >
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {t("labs.copyLink")}
            </button>
          ) : null}
        </div>
      </form>
      {sent.length ? (
        <ul className="flex flex-col gap-2 text-sm">
          {sent.slice(0, 10).map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
              <span>
                <span className="font-medium">{s.patient}</span> · {s.tests.join(", ")} · <span className="text-muted-foreground">{s.lab}</span>
              </span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s.booked ? "bg-success-soft" : "bg-muted text-muted-foreground"}`}>
                {s.booked ? t("labs.suggestBooked") : t("labs.suggestWaiting")}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
