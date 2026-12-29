"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, Send, Users } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "title", header: "Title" },
  { id: "body", header: "Message" },
  { id: "sent", header: "Sent" },
  { id: "to", header: "Sent to" },
  { id: "patients", header: "Patients", align: "right" },
];

type Overview = {
  from: string;
  remaining: number;
  limit: number;
  audiences: { all: number; recent6: number; recent12: number };
  branches: { id: string; name: string; count: number }[];
  tags?: { tag: string; count: number }[];
  history: {
    id: string;
    title: string;
    body: string;
    href: string | null;
    audience: string;
    months: number | null;
    branch: string | null;
    tag?: string | null;
    recipients: number;
    createdAt: string;
  }[];
};

const when = (iso: string) => formatDate(iso);
const sentTo = (h: Overview["history"][number]) =>
  h.audience === "tag" ? `tagged “${h.tag}”` : h.audience === "branch" ? h.branch : h.audience === "recent" ? `last ${h.months} months` : "everyone";

export function AnnouncementComposer({
  scope,
  data,
  initialAudience,
}: {
  scope: "clinic" | "doctor";
  data: Overview;
  /** e.g. "tag:diabetic" from the patient list. */
  initialAudience?: string;
}) {
  const router = useRouter();
  const options = [
    { value: "all", label: `Everyone who has visited (${data.audiences.all})`, count: data.audiences.all },
    { value: "recent:6", label: `Seen in the last 6 months (${data.audiences.recent6})`, count: data.audiences.recent6 },
    { value: "recent:12", label: `Seen in the last 12 months (${data.audiences.recent12})`, count: data.audiences.recent12 },
    ...data.branches.map((b) => ({ value: `branch:${b.id}`, label: `${b.name} patients (${b.count})`, count: b.count })),
    // Plan E2: patients the doctor tagged, e.g. "diabetic".
    ...(data.tags ?? []).map((t) => ({ value: `tag:${t.tag}`, label: `Tagged “${t.tag}” (${t.count})`, count: t.count })),
  ];
  const [audience, setAudience] = useState(
    initialAudience && options.some((o) => o.value === initialAudience) ? initialAudience : options[0]!.value,
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [href, setHref] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const count = options.find((o) => o.value === audience)?.count ?? 0;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const ok = await confirm({
      title: `Send to ${count} patient${count === 1 ? "" : "s"}?`,
      confirmLabel: "Send announcement",
    });
    if (!ok) return;
    setBusy(true);
    setMsg(null);
    const [kind, arg] = audience.split(":");
    const res = await fetch("/api/v1/me/announcements", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scope,
        title,
        body,
        href: href.trim() || null,
        audience: kind,
        months: kind === "recent" ? Number(arg) : null,
        branchId: kind === "branch" ? arg : null,
        tag: kind === "tag" ? audience.slice(4) : null,
      }),
    }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) {
      setMsg({ ok: false, text: out.message ?? "Could not send." });
      return;
    }
    setMsg({ ok: true, text: `Sent to ${out.recipients} patients.` });
    setTitle("");
    setBody("");
    setHref("");
    router.refresh();
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      {confirmDialog}
      <form onSubmit={(e) => void send(e)} className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 font-semibold">
            <Megaphone className="size-4 text-brand" aria-hidden /> New announcement
          </h2>
          <span className="text-xs text-muted-foreground">
            {data.remaining} of {data.limit} left this month
          </span>
        </div>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Who should get it
          <select className="uv-input h-10" value={audience} onChange={(e) => setAudience(e.target.value)}>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Title
          <input
            className="uv-input h-10"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Free diabetes check-up camp on Sunday"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Message
          <textarea
            className="uv-input min-h-28 py-2"
            required
            maxLength={600}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Sugar and BP checks from 9 am to 1 pm. No booking needed."
          />
          <span className="self-end text-[10px]">{body.length}/600</span>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Link (optional)
          <input
            className="uv-input h-10"
            value={href}
            onChange={(e) => setHref(e.target.value)}
            placeholder="/book/your-page or https://…"
          />
        </label>

        <div className="rounded-xl border border-dashed border-border p-3">
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Preview</p>
          <p className="text-sm font-semibold">
            {data.from}: {title || "Your title"}
          </p>
          <p className="text-sm text-muted-foreground">{body || "Your message appears here."}</p>
        </div>

        {msg ? (
          <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-brand" : "text-destructive"}`}>
            {msg.text}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="size-3.5" aria-hidden /> {count} patients · goes to their inbox and app; WhatsApp only if they opted in
          </span>
          <button type="submit" disabled={busy || !data.remaining || !count} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm disabled:opacity-50">
            <Send className="size-4" aria-hidden /> Send
          </button>
        </div>
      </form>

      <section className="uv-panel flex flex-col gap-2 p-4">
        <h2 className="text-sm font-semibold">Sent</h2>
        {data.history.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing sent yet. Use this for health camps, new timings or holidays. Patients can switch these off any time.
          </p>
        ) : (
          <DataList
            listId={`${scope}-announcements`}
            label="Sent announcements"
            columns={COLUMNS}
            cardsClassName="flex flex-col divide-y divide-border"
            rows={data.history.map((h) => ({
              id: h.id,
              cells: {
                title: { v: h.title, node: <span className="font-medium">{h.title}</span> },
                body: { v: h.body, node: <span className="line-clamp-2 min-w-48">{h.body}</span> },
                sent: { v: when(h.createdAt), sort: h.createdAt },
                to: { v: sentTo(h) },
                patients: { v: h.recipients },
              },
              card: (
                <div className="flex flex-col gap-0.5 py-2.5">
                  <span className="text-sm font-medium">{h.title}</span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{h.body}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {when(h.createdAt)} · {h.recipients} patients · {sentTo(h)}
                  </span>
                </div>
              ),
            }))}
          />
        )}
      </section>
    </div>
  );
}
