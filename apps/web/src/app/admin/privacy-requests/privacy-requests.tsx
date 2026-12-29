"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, CalendarClock, CircleCheck, Eraser, FileDown, Inbox, Mail, OctagonAlert, Phone, UserRound } from "lucide-react";
import type { AdminPrivacyRequestDto } from "@docbook/business-logic";
import { PRIVACY_REASON_MAX } from "@docbook/validation";
import { ErasureLists } from "@/components/privacy/erasure-lists";
import { Badge } from "@/components/ui/badge";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/lib/format-ist";
import { HUE_TILE } from "@/lib/hues";
import { humanizeEnum } from "@/lib/status";
import { cn } from "@/lib/utils";

const age = (days: number) => (days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`);

const TYPE_LABEL = { EXPORT: "Data copy", ERASURE: "Erasure" };

const OPEN_COLUMNS: DataListColumn[] = [
  { id: "asked", header: "Asked" },
  { id: "type", header: "Request" },
  { id: "name", header: "Name" },
  { id: "email", header: "Email" },
  { id: "phone", header: "Phone" },
  { id: "late", header: "More than 7 days" },
  { id: "blockers", header: "Cannot be erased yet", hiddenByDefault: true },
  { id: "actions", header: "Actions", actions: true },
];

const RECENT_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "type", header: "Request" },
  { id: "asked", header: "Asked" },
  { id: "closed", header: "Closed" },
  { id: "reason", header: "Why declined" },
  { id: "status", header: "Status" },
];

export function PrivacyRequests({ data }: { data: { open: AdminPrivacyRequestDto[]; recent: AdminPrivacyRequestDto[] } }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Open ({data.open.length})</h2>
        <DataList
          listId="admin-privacy-open"
          label="Open requests"
          columns={OPEN_COLUMNS}
          cardsClassName="grid items-start gap-4 xl:grid-cols-2"
          rows={data.open.map((r) => ({
            id: r.id,
            cells: {
              asked: { v: formatDate(r.createdAt), sort: r.createdAt },
              type: { v: TYPE_LABEL[r.type] },
              name: { v: r.person?.name ?? "Deleted account" },
              email: { v: r.person?.email },
              phone: { v: r.person?.phone },
              late: { v: r.late ? "Yes" : "No" },
              blockers: { v: r.blockers.join("; ") || null },
              actions: {
                v: null,
                node: (
                  <button
                    type="button"
                    className="uv-btn-secondary h-9 px-3 text-sm"
                    aria-expanded={openId === r.id}
                    onClick={() => setOpenId(openId === r.id ? null : r.id)}
                  >
                    {openId === r.id ? "Close" : "Open"}
                  </button>
                ),
              },
            },
            card: <OpenRequest r={r} />,
            detail: openId === r.id ? <OpenRequest r={r} /> : undefined,
          }))}
          empty={
            <p className="uv-panel flex items-center gap-3 p-4 text-sm text-muted-foreground">
              <Inbox className="size-5 shrink-0 text-hue-teal" aria-hidden />
              No request is waiting.
            </p>
          }
        />
      </section>
      {data.recent.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">Recently closed</h2>
          <DataList
            listId="admin-privacy-closed"
            label="Recently closed"
            columns={RECENT_COLUMNS}
            cardsClassName="uv-panel flex flex-col divide-y divide-border px-4"
            rows={data.recent.map((r) => ({
              id: r.id,
              cells: {
                name: { v: r.person?.name ?? "Deleted account" },
                type: { v: TYPE_LABEL[r.type] },
                asked: { v: formatDate(r.createdAt), sort: r.createdAt },
                closed: { v: r.completedAt ? formatDate(r.completedAt) : null, sort: r.completedAt },
                reason: { v: r.declineReason },
                status: { v: humanizeEnum(r.status), node: <StatusBadge status={r.status} /> },
              },
              card: (
                <div className="flex items-center gap-3 py-3 text-sm">
                  <TypeIcon type={r.type} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-words">{r.person?.name ?? "Deleted account"}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {r.type === "EXPORT" ? "Data copy" : "Erasure"} · asked {formatDate(r.createdAt)}
                      {r.completedAt ? ` · closed ${formatDate(r.completedAt)}` : ""}
                    </p>
                    {r.declineReason ? <p className="break-words whitespace-pre-line text-muted-foreground">{r.declineReason}</p> : null}
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ),
            }))}
          />
        </section>
      ) : null}
    </div>
  );
}

function TypeIcon({ type }: { type: AdminPrivacyRequestDto["type"] }) {
  const Icon = type === "EXPORT" ? FileDown : Eraser;
  return (
    <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-2xl", HUE_TILE[type === "EXPORT" ? "sky" : "rose"])}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

function OpenRequest({ r }: { r: AdminPrivacyRequestDto }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [erasing, setErasing] = useState(false);
  const [word, setWord] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const { person } = r;
  const fieldId = `erase-${r.id}`;

  async function send(body: { action: "prepare" } | { action: "decline"; reason: string } | { action: "erase"; confirm: string }) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/admin/privacy-requests/${encodeURIComponent(r.id)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) {
      const data = (await res?.json().catch(() => null)) as { message?: string } | null;
      setError(data?.message ?? "That did not work. Nothing was changed. Try again.");
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <article className={cn("uv-panel flex min-w-0 flex-col gap-3 p-4 sm:p-5", r.late && "ring-2 ring-hue-amber")}>
      <div className="flex items-start gap-3">
        <TypeIcon type={r.type} />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold">{r.type === "EXPORT" ? "Wants a copy of their data" : "Wants their data erased"}</h3>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground tabular-nums">
            <CalendarClock className="size-4 shrink-0" aria-hidden />
            {formatDate(r.createdAt)}, {age(r.ageDays)}
            {r.late ? (
              <Badge tone="warning" dot>
                More than 7 days
              </Badge>
            ) : null}
          </p>
        </div>
      </div>
      {person ? (
        <ul className="flex flex-col gap-1 text-sm">
          <li className="flex items-center gap-2 font-medium">
            <UserRound className="size-4 shrink-0 text-hue-teal" aria-hidden />
            <span className="min-w-0 break-words">{person.name}</span>
          </li>
          <li className="flex items-center gap-2">
            <Mail className="size-4 shrink-0 text-hue-sky" aria-hidden />
            <span className="min-w-0 break-all">{person.email}</span>
          </li>
          {person.phone ? (
            <li className="flex items-center gap-2 tabular-nums">
              <Phone className="size-4 shrink-0 text-hue-mint" aria-hidden />
              {person.phone}
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">This account no longer exists.</p>
      )}

      {r.type === "EXPORT" ? (
        <>
          <p className="text-sm text-muted-foreground">You do not see the copy. The person can download it from their privacy page for 7 days and gets a notice.</p>
          <button type="button" disabled={busy || !person} className="uv-btn-primary h-10 gap-1.5 self-start px-4 text-sm max-md:min-h-11" onClick={() => void send({ action: "prepare" })}>
            <FileDown className="size-4" aria-hidden />
            {busy ? "Preparing…" : "Prepare copy"}
          </button>
        </>
      ) : r.blockers.length ? (
        <div className="flex flex-col gap-2 rounded-xl bg-hue-amber-soft p-3 text-sm">
          <p className="flex items-center gap-2 font-medium">
            <OctagonAlert className="size-4 shrink-0 text-hue-amber" aria-hidden />
            Cannot be erased yet
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-8">
            {r.blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      ) : erasing ? (
        <form
          className="flex flex-col gap-4 rounded-xl border border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (understood && word === "ERASE") void send({ action: "erase", confirm: word });
          }}
        >
          <p className="text-sm font-medium">Erase {person?.name}? This cannot be undone, not even by support.</p>
          <p className="text-sm text-muted-foreground">This is what the person was told:</p>
          <ErasureLists />
          <label className="flex min-h-11 items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
            I checked that this is the right person and that they really asked for it.
          </label>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={fieldId} className="text-sm font-medium">
              Type ERASE to confirm
            </label>
            <input id={fieldId} value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="uv-field h-10 max-w-48 max-md:h-11" />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || !understood || word !== "ERASE"} className="uv-btn-danger h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
              <Eraser className="size-4" aria-hidden />
              {busy ? "Erasing…" : "Erase for good"}
            </button>
            <button type="button" disabled={busy} className="uv-btn-secondary h-10 px-4 text-sm max-md:min-h-11" onClick={() => setErasing(false)}>
              Not now
            </button>
          </div>
        </form>
      ) : (
        <button type="button" disabled={busy || !person} className="uv-btn-secondary h-10 gap-1.5 self-start px-4 text-sm max-md:min-h-11" onClick={() => { setErasing(true); setDeclining(false); }}>
          <Eraser className="size-4" aria-hidden />
          Erase…
        </button>
      )}
      {r.type === "ERASURE" && !r.blockers.length && !erasing ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CircleCheck className="size-4 shrink-0 text-hue-mint" aria-hidden />
          No open visits, bookings or duties.
        </p>
      ) : null}
      {declining ? (
        <form
          className="flex flex-col gap-3 rounded-xl border border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim().length >= 10) void send({ action: "decline", reason: reason.trim() });
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`decline-${r.id}`} className="text-sm font-medium">
              Why can this not be done?
            </label>
            <textarea
              id={`decline-${r.id}`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={PRIVACY_REASON_MAX}
              rows={3}
              required
              aria-describedby={`decline-hint-${r.id}`}
              className="uv-field min-h-20 py-2"
            />
            <p id={`decline-hint-${r.id}`} className="text-xs text-muted-foreground">
              The person reads this on their privacy page and can ask again. At least 10 characters.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || reason.trim().length < 10} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
              <Ban className="size-4" aria-hidden />
              {busy ? "Declining…" : "Decline request"}
            </button>
            <button type="button" disabled={busy} className="uv-btn-secondary h-10 px-4 text-sm max-md:min-h-11" onClick={() => setDeclining(false)}>
              Not now
            </button>
          </div>
        </form>
      ) : erasing ? null : (
        <button type="button" disabled={busy} className="uv-btn-secondary h-10 gap-1.5 self-start px-4 text-sm max-md:min-h-11" onClick={() => setDeclining(true)}>
          <Ban className="size-4" aria-hidden />
          Decline…
        </button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </article>
  );
}
