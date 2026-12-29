"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowUpRight, Check, Eye, EyeOff, Loader2, Pencil, RotateCcw, X } from "lucide-react";
import { StatusChip } from "@/components/community/status-chip";
import { shortDate } from "@/components/community/format";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

type Answer = { id: string; body: string; status: string; createdAt: string; doctorName: string; doctorSlug: string };
type Item = {
  id: string;
  slug: string;
  title: string;
  details: string;
  ageYears: number | null;
  gender: string;
  forSelf: boolean;
  anonymous: boolean;
  askerFirstName: string | null;
  askerEmail: string;
  status: string;
  emergencyFlag: boolean;
  rejectionReason: string | null;
  specialityId: string;
  concernId: string | null;
  speciality: string;
  concern: string | null;
  createdAt: string;
  answers: Answer[];
};

const REASONS = [
  "Not a health question",
  "Contains personal details (phone, address or ID)",
  "Needs urgent care, not an online answer",
  "Duplicate question",
  "Not enough detail to answer",
  "Advertising or spam",
];

const STATUS_LABEL: Record<string, string> = { PENDING: "Waiting", APPROVED: "With doctors", ANSWERED: "Answered", REJECTED: "Rejected" };

const COLUMNS: DataListColumn[] = [
  { id: "date", header: "Asked" },
  { id: "title", header: "Question" },
  { id: "details", header: "Details", hiddenByDefault: true },
  { id: "speciality", header: "Speciality" },
  { id: "problem", header: "Problem" },
  { id: "asker", header: "Asked by" },
  { id: "email", header: "Email" },
  { id: "emergency", header: "Emergency words" },
  { id: "answers", header: "Answers", align: "right" },
  { id: "status", header: "Status" },
  { id: "reason", header: "Why rejected", hiddenByDefault: true },
  { id: "actions", header: "Actions", actions: true },
];

export function ModerationQueue({
  items,
  specialities,
  concerns,
}: {
  items: Item[];
  specialities: Array<{ id: string; name: string }>;
  concerns: Array<{ id: string; name: string; specialityId: string }>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <DataList
      listId="admin-questions"
      label="Health questions"
      columns={COLUMNS}
      rows={items.map((q) => {
        const row = <Row q={q} specialities={specialities} concerns={concerns} />;
        const open = openId === q.id;
        return {
          id: q.id,
          keywords: q.answers.map((a) => `${a.doctorName} ${a.body}`).join(" "),
          cells: {
            date: { v: shortDate(q.createdAt), sort: q.createdAt },
            title: { v: q.title, node: <span className="font-medium">{q.title}</span> },
            details: { v: q.details, node: <span className="line-clamp-3 min-w-56">{q.details}</span> },
            speciality: { v: q.speciality },
            problem: { v: q.concern },
            asker: { v: q.anonymous ? "Anonymous" : (q.askerFirstName ?? "No first name") },
            email: { v: q.askerEmail },
            emergency: { v: q.emergencyFlag ? "Yes" : "No" },
            answers: { v: q.answers.length },
            status: { v: STATUS_LABEL[q.status] ?? q.status, node: <StatusChip status={q.status} label={STATUS_LABEL[q.status] ?? q.status} /> },
            reason: { v: q.rejectionReason },
            actions: {
              v: null,
              node: (
                <button type="button" className="uv-btn-secondary h-8 px-3 text-xs" aria-expanded={open} onClick={() => setOpenId(open ? null : q.id)}>
                  {open ? "Close" : "Open"}
                </button>
              ),
            },
          },
          card: row,
          detail: open ? row : undefined,
        };
      })}
      empty={<p className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">Nothing here. Good work.</p>}
    />
  );
}

function Row({
  q,
  specialities,
  concerns,
}: {
  q: Item;
  specialities: Array<{ id: string; name: string }>;
  concerns: Array<{ id: string; name: string; specialityId: string }>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "reject">("view");
  const [title, setTitle] = useState(q.title);
  const [details, setDetails] = useState(q.details);
  const [specialityId, setSpecialityId] = useState(q.specialityId);
  const [concernId, setConcernId] = useState(q.concernId ?? "");
  const [reason, setReason] = useState(REASONS[0]!);

  async function call(key: string, url: string, body: unknown) {
    setBusy(key);
    setError(null);
    const res = await fetch(url, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const json = (res ? await res.json().catch(() => null) : null) as { message?: string } | null;
    setBusy(null);
    if (!res?.ok) {
      setError(json?.message ?? "Something went wrong.");
      return false;
    }
    setMode("view");
    router.refresh();
    return true;
  }
  const patch = (key: string, body: unknown) => call(key, `/api/v1/admin/questions/${encodeURIComponent(q.id)}`, body);
  const about = [
    q.anonymous ? "Anonymous" : (q.askerFirstName ?? "No first name"),
    q.ageYears != null ? `${q.ageYears} yrs` : null,
    q.gender !== "undisclosed" ? q.gender : null,
    q.forSelf ? null : "for someone else",
  ]
    .filter(Boolean)
    .join(" · ");
  const btn = "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium disabled:opacity-50";

  return (
    <article className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <StatusChip status={q.status} label={STATUS_LABEL[q.status] ?? q.status} />
        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand-ink">{q.speciality}</span>
        {q.concern ? <span className="rounded-full bg-muted px-2.5 py-0.5">{q.concern}</span> : null}
        {q.emergencyFlag ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-0.5 font-semibold text-warning">
            <AlertTriangle className="size-3" aria-hidden /> Emergency words
          </span>
        ) : null}
        <span className="text-muted-foreground">
          {shortDate(q.createdAt)} · {about} · {q.askerEmail}
        </span>
      </div>

      {mode === "edit" ? (
        <div className="mt-3 flex flex-col gap-2">
          <input className="uv-input h-10 rounded-lg" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} aria-label="Title" />
          <textarea className="uv-input h-auto min-h-28 rounded-lg py-2" value={details} maxLength={3000} onChange={(e) => setDetails(e.target.value)} aria-label="Details" />
          <div className="grid gap-2 sm:grid-cols-2">
            <select className="uv-input h-10 rounded-lg" value={specialityId} onChange={(e) => (setSpecialityId(e.target.value), setConcernId(""))} aria-label="Speciality">
              {specialities.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select className="uv-input h-10 rounded-lg" value={concernId} onChange={(e) => setConcernId(e.target.value)} aria-label="Problem">
              <option value="">No problem tag</option>
              {concerns
                .filter((c) => c.specialityId === specialityId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className={`${btn} bg-brand text-on-brand`}
              disabled={busy !== null}
              onClick={() => void patch("save", { title, details, specialityId, concernId: concernId || null })}
            >
              {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} Save edits
            </button>
            <button type="button" className={`${btn} border border-border`} onClick={() => setMode("view")}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="mt-2 font-semibold leading-snug">{q.title}</h3>
          <p className="mt-1 whitespace-pre-line text-sm text-foreground/85">{q.details}</p>
          {q.status === "REJECTED" && q.rejectionReason ? <p className="mt-1 text-xs text-muted-foreground">Reason: {q.rejectionReason}</p> : null}
        </>
      )}

      {mode === "reject" ? (
        <div className="mt-3 flex flex-col gap-2 rounded-xl bg-muted/60 p-3 sm:flex-row sm:items-center">
          <select className="uv-input h-9 flex-1 rounded-lg text-sm" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason shown to the patient">
            {REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <button type="button" className={`${btn} bg-destructive text-white`} disabled={busy !== null} onClick={() => void patch("reject", { action: "reject", reason })}>
              {busy === "reject" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <X className="size-4" aria-hidden />} Reject
            </button>
            <button type="button" className={`${btn} border border-border bg-card`} onClick={() => setMode("view")}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {q.answers.length ? (
        <ul className="mt-3 flex flex-col gap-2">
          {q.answers.map((a) => (
            <li key={a.id} className={`rounded-xl border p-3 text-sm ${a.status === "HIDDEN" ? "border-dashed border-border opacity-70" : "border-success/25 bg-success-soft/40"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/doctor/${a.doctorSlug}`} className="font-medium hover:underline" target="_blank">
                  {a.doctorName}
                </Link>
                <button
                  type="button"
                  className={`${btn} h-7 border border-border bg-card text-xs`}
                  disabled={busy !== null}
                  onClick={() =>
                    void call(`a-${a.id}`, `/api/v1/admin/questions/answers/${encodeURIComponent(a.id)}`, {
                      status: a.status === "HIDDEN" ? "PUBLISHED" : "HIDDEN",
                    })
                  }
                >
                  {a.status === "HIDDEN" ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
                  {a.status === "HIDDEN" ? "Show answer" : "Hide answer"}
                </button>
              </div>
              <p className="mt-1 line-clamp-4 whitespace-pre-line text-foreground/85">{a.body}</p>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {mode === "view" ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {q.status === "PENDING" ? (
            <button type="button" className={`${btn} bg-brand text-on-brand`} disabled={busy !== null} onClick={() => void patch("approve", { action: "approve" })}>
              {busy === "approve" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} Approve
            </button>
          ) : null}
          {q.status === "REJECTED" ? (
            <button type="button" className={`${btn} bg-brand text-on-brand`} disabled={busy !== null} onClick={() => void patch("restore", { action: "restore" })}>
              <RotateCcw className="size-4" aria-hidden /> Restore
            </button>
          ) : null}
          <button type="button" className={`${btn} border border-border`} onClick={() => setMode("edit")}>
            <Pencil className="size-4" aria-hidden /> Edit
          </button>
          {q.status !== "REJECTED" ? (
            <button type="button" className={`${btn} border border-border text-destructive`} onClick={() => setMode("reject")}>
              <X className="size-4" aria-hidden /> {q.status === "PENDING" ? "Reject" : "Take down"}
            </button>
          ) : null}
          {q.status === "ANSWERED" ? (
            <Link href={`/questions/${q.slug}`} target="_blank" className={`${btn} border border-border`}>
              Public page <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
