"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Loader2, Mail, Megaphone, Newspaper, Send, UserCheck, UserMinus, UserPlus, X } from "lucide-react";
import { StatusChip } from "@/components/community/status-chip";
import { shortDate } from "@/components/community/format";

type Issue = {
  id: string;
  kind: string;
  periodKey: string;
  subject: string;
  status: string;
  recipientCount: number;
  createdAt: string;
  finishedAt: string | null;
};

type Overview = {
  subscribers: Record<string, number>;
  digestAudience: number;
  productAudience: number;
  issues: Issue[];
};

type Preview = { subject: string; html: string; recipients: number; empty?: boolean; alreadyThisMonth?: string | null; periodKey?: string };

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  const json = (res ? await res.json().catch(() => null) : null) as (T & { message?: string }) | null;
  if (!res?.ok) throw new Error(json?.message ?? "Something went wrong. Please try again.");
  return json as T;
}

const DAY = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

export function NewsletterAdmin({ overview, digestEnabled, digestDay }: { overview: Overview; digestEnabled: boolean; digestDay: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [update, setUpdate] = useState({ subject: "", body: "" });

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  const stats = [
    { label: "Confirmed", value: overview.subscribers.ACTIVE ?? 0, icon: UserCheck, tone: "bg-success-soft text-success" },
    { label: "Waiting to confirm", value: overview.subscribers.PENDING ?? 0, icon: UserPlus, tone: "bg-warning-soft text-warning" },
    { label: "Unsubscribed", value: overview.subscribers.UNSUBSCRIBED ?? 0, icon: UserMinus, tone: "bg-muted text-muted-foreground" },
    { label: "Digest audience", value: overview.digestAudience, icon: Newspaper, tone: "bg-brand-soft text-brand-ink" },
    { label: "Product updates", value: overview.productAudience, icon: Megaphone, tone: "bg-info-soft text-info" },
  ];
  const queued = overview.issues.some((i) => i.status === "QUEUED" || i.status === "SENDING");

  return (
    <div className="flex flex-col gap-5">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map((s) => (
          <li key={s.label} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5">
            <span className={`inline-flex size-9 items-center justify-center rounded-xl ${s.tone}`}>
              <s.icon className="size-4" aria-hidden />
            </span>
            <span>
              <span className="block text-lg font-semibold leading-tight tabular-nums">{s.value}</span>
              <span className="text-xs text-muted-foreground">{s.label}</span>
            </span>
          </li>
        ))}
      </ul>

      {error ? (
        <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="rounded-xl bg-success-soft px-3 py-2 text-sm text-success">
          {notice}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <header className="flex items-start gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
              <Newspaper className="size-4" aria-hidden />
            </span>
            <div>
              <h2 className="font-semibold">Monthly patient digest</h2>
              <p className="text-sm text-muted-foreground">
                {digestEnabled
                  ? `Sends automatically on the ${DAY(digestDay)} of each month (after 9am IST) when there is something new.`
                  : "Automatic sending is off in Settings. You can still send one by hand."}
              </p>
            </div>
          </header>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="uv-btn-secondary h-9 gap-1.5 rounded-lg px-3 text-sm"
              disabled={Boolean(busy)}
              onClick={() =>
                run("digest-preview", async () => {
                  setPreview(await api<Preview>("/api/v1/admin/newsletter/digest"));
                })
              }
            >
              {busy === "digest-preview" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              Preview this month
            </button>
            <button
              type="button"
              className="uv-btn-primary h-9 gap-1.5 rounded-lg px-3 text-sm"
              disabled={Boolean(busy)}
              onClick={() =>
                run("digest-send", async () => {
                  if (!window.confirm(`Send this month's digest to ${overview.digestAudience} subscribers?`)) return;
                  await api("/api/v1/admin/newsletter/digest", "POST");
                  setNotice("Digest queued. It goes out in batches over the next few minutes.");
                  router.refresh();
                })
              }
            >
              {busy === "digest-send" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
              Send now
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <header className="flex items-start gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-info-soft text-info">
              <Megaphone className="size-4" aria-hidden />
            </span>
            <div>
              <h2 className="font-semibold">Product update for doctors and clinics</h2>
              <p className="text-sm text-muted-foreground">Goes only to people who ticked product updates ({overview.productAudience} now). Plain text; blank lines start new paragraphs.</p>
            </div>
          </header>
          <input
            className="uv-input h-10 rounded-lg text-sm"
            placeholder="Subject, e.g. New: patient reminders on WhatsApp"
            maxLength={140}
            value={update.subject}
            onChange={(e) => setUpdate((u) => ({ ...u, subject: e.target.value }))}
          />
          <textarea
            className="uv-input min-h-32 rounded-lg py-2 text-sm leading-relaxed"
            placeholder="What changed and why it helps. Keep it short."
            maxLength={20000}
            value={update.body}
            onChange={(e) => setUpdate((u) => ({ ...u, body: e.target.value }))}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="uv-btn-secondary h-9 gap-1.5 rounded-lg px-3 text-sm"
              disabled={Boolean(busy)}
              onClick={() =>
                run("update-preview", async () => {
                  setPreview(await api<Preview>("/api/v1/admin/newsletter/updates/preview", "POST", update));
                })
              }
            >
              {busy === "update-preview" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              Preview
            </button>
            <button
              type="button"
              className="uv-btn-primary h-9 gap-1.5 rounded-lg px-3 text-sm"
              disabled={Boolean(busy) || !update.subject.trim() || !update.body.trim()}
              onClick={() =>
                run("update-send", async () => {
                  if (!window.confirm(`Send "${update.subject}" to ${overview.productAudience} people?`)) return;
                  await api("/api/v1/admin/newsletter/updates", "POST", update);
                  setUpdate({ subject: "", body: "" });
                  setNotice("Update queued. It goes out in batches over the next few minutes.");
                  router.refresh();
                })
              }
            >
              {busy === "update-send" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
              Send update
            </button>
          </div>
        </section>
      </div>

      {preview ? (
        <section aria-label="Email preview" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Subject</p>
              <p className="font-semibold">{preview.subject}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {preview.recipients} recipients
                {preview.empty ? " · nothing new this month, so it won't send" : ""}
                {preview.alreadyThisMonth ? ` · this month's digest is already ${preview.alreadyThisMonth.toLowerCase()}` : ""}
              </p>
            </div>
            <button type="button" onClick={() => setPreview(null)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted" aria-label="Close preview">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-[560px] w-full rounded-xl border border-border bg-white" />
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Sends</h2>
          {queued ? (
            <button
              type="button"
              className="uv-btn-secondary h-8 gap-1.5 rounded-lg px-3 text-sm"
              disabled={Boolean(busy)}
              onClick={() =>
                run("process", async () => {
                  const r = await api<{ sent: number }>("/api/v1/admin/newsletter/process", "POST");
                  setNotice(`Sent ${r.sent} emails in this batch.`);
                  router.refresh();
                })
              }
            >
              {busy === "process" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Mail className="size-4" aria-hidden />}
              Send next batch now
            </button>
          ) : null}
        </div>
        {overview.issues.length ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Email</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Sent to</th>
                  <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Created</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {overview.issues.map((i) => (
                  <tr key={i.id} className="border-t border-border/70">
                    <td className="px-4 py-3">
                      <p className="font-medium">{i.subject}</p>
                      <p className="text-xs text-muted-foreground">{i.kind === "DIGEST" ? `Digest · ${i.periodKey}` : "Product update"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={i.status} label={i.status.charAt(0) + i.status.slice(1).toLowerCase()} />
                    </td>
                    <td className="hidden px-4 py-3 tabular-nums sm:table-cell">{i.recipientCount}</td>
                    <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">{shortDate(i.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {i.status === "QUEUED" ? (
                        <button
                          type="button"
                          className="text-sm text-muted-foreground hover:text-destructive"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            run("cancel", async () => {
                              await api(`/api/v1/admin/newsletter/issues/${i.id}/cancel`, "POST");
                              router.refresh();
                            })
                          }
                        >
                          Cancel
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-card px-6 py-8 text-center text-sm text-muted-foreground">No sends yet.</p>
        )}
      </section>
    </div>
  );
}
