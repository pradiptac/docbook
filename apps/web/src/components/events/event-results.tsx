"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  Droplet,
  Footprints,
  HeartPulse,
  Info,
  MessageSquareHeart,
  Phone,
  Scale,
  Send,
  ShieldCheck,
  Star,
  ThumbsUp,
  UserCheck,
  UserX,
} from "lucide-react";
import type {
  CallBackRow,
  CallStatus,
  EventResults as Results,
} from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { Chip, KindTile } from "./event-bits";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const CALL_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "age", header: "Age", align: "right" },
  { id: "phone", header: "Mobile" },
  { id: "reading", header: "Reading" },
  { id: "why", header: "Why" },
  { id: "status", header: "Call" },
  { id: "note", header: "Note" },
  { id: "record", header: "Health record" },
];

const COMMENT_COLUMNS: DataListColumn[] = [
  { id: "rating", header: "Stars", align: "right" },
  { id: "comment", header: "Comment" },
  { id: "date", header: "Date" },
  { id: "recommend", header: "Would recommend" },
];

const input =
  "w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40";

async function send(method: string, url: string, body: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  > & { message?: string };
  if (!res.ok)
    throw new Error(json.message || "Something went wrong. Please try again.");
  return json;
}

const CALL_HUE: Record<CallStatus, Hue | "grey"> = {
  to_call: "amber",
  called: "sky",
  no_answer: "peach",
  booked: "mint",
  not_needed: "grey",
};

function Section({
  title,
  icon: Icon,
  hue,
  children,
  action,
}: {
  title: string;
  icon: typeof Star;
  hue: Hue;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl",
            HUE_TILE[hue],
          )}
        >
          <Icon className="size-4.5" aria-hidden />
        </span>
        <h2 className="flex-1 font-heading text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Stars({ value, size = "size-4" }: { value: number; size?: string }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            size,
            n <= Math.round(value)
              ? "fill-hue-amber text-hue-amber"
              : "text-border",
          )}
          aria-hidden
        />
      ))}
    </span>
  );
}

function CallRow({
  row,
  statuses,
  apiBase,
  onSaved,
}: {
  row: CallBackRow;
  statuses: Results["callStatuses"];
  apiBase: string;
  onSaved: (r: CallBackRow) => void;
}) {
  const [status, setStatus] = useState<CallStatus>(row.callStatus);
  const [note, setNote] = useState(row.callNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty =
    status !== row.callStatus || note.trim() !== (row.callNote ?? "");
  async function save() {
    setBusy(true);
    setError(null);
    try {
      const r = (await send(
        "PUT",
        `${apiBase}/call-back/${encodeURIComponent(row.signupId)}`,
        {
          status,
          note,
        },
      )) as { row: CallBackRow };
      onSaved(r.row);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-background p-3">
      <div className="flex flex-wrap items-start gap-2">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl",
            HUE_TILE.amber,
          )}
        >
          <Activity className="size-4.5" aria-hidden />
        </span>
        <div className="flex min-w-[10rem] flex-1 flex-col">
          <span className="font-medium text-foreground">
            {row.name}
            {row.age != null ? (
              <span className="font-normal text-muted-foreground">
                {" "}
                · {row.age} yrs
              </span>
            ) : null}
          </span>
          {row.phone ? (
            <a
              href={`tel:${row.phone}`}
              className="inline-flex w-fit items-center gap-1 text-sm text-brand hover:underline"
            >
              <Phone className="size-3.5" aria-hidden />
              {row.phone}
            </a>
          ) : (
            <span className="text-sm text-muted-foreground">
              No mobile number
            </span>
          )}
          <span className="text-sm text-foreground/80">{row.reading}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {row.walkIn ? <Chip hue="peach">Walk-in</Chip> : null}
          {row.savedToRecord ? (
            <Chip hue="teal">
              <ShieldCheck className="size-3.5" aria-hidden />
              In record
            </Chip>
          ) : null}
          <Chip hue={CALL_HUE[row.callStatus]}>{row.callStatusLabel}</Chip>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {row.flags.map((f) => (
          <span
            key={f.kind}
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-medium",
              f.tone === 2 ? HUE_TILE.peach : HUE_TILE.amber,
            )}
          >
            {f.label}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Call
          <select
            className={cn(input, "h-9 w-40")}
            value={status}
            onChange={(e) => setStatus(e.target.value as CallStatus)}
            aria-label={`Call status for ${row.name}`}
          >
            {statuses.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
          Note
          <input
            className={cn(input, "h-9")}
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Booked for Monday, asked to recheck at home…"
            aria-label={`Call note for ${row.name}`}
          />
        </label>
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy || !dirty}
          className="uv-btn-primary h-9 rounded-xl px-3 text-sm font-semibold disabled:opacity-50"
        >
          Save
        </button>
      </div>
      {row.callUpdated ? (
        <span className="text-xs text-muted-foreground">
          Updated {row.callUpdated}
        </span>
      ) : null}
      {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
        </div>
  );
}

function ThankYouForm({
  results,
  apiBase,
  onSent,
}: {
  results: Results;
  apiBase: string;
  onSent: (r: Results) => void;
}) {
  const [note, setNote] = useState(
    `Thank you for coming to ${results.event.title}. We hope it was useful. If any reading was outside the usual range, please book a check soon. Take care.`,
  );
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = results.leafletChoices.filter((l) => l.mine);
  const library = results.leafletChoices.filter((l) => !l.mine);
  async function submit() {
    setBusy(true);
    setError(null);
    try {
      onSent(
        (await send("POST", `${apiBase}/thank-you`, {
          note,
          leaflets: picked,
        })) as unknown as Results,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const toggle = (k: string) =>
    setPicked((p) =>
      p.includes(k) ? p.filter((x) => x !== k) : p.length >= 5 ? p : [...p, k],
    );
  const group = (title: string, items: typeof mine) =>
    items.length ? (
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-xs font-medium text-muted-foreground">
          {title}
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {items.map((l) => {
            const on = picked.includes(l.key);
            return (
              <label
                key={l.key}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors",
                  on
                    ? "border-transparent bg-hue-teal-soft text-hue-teal"
                    : "border-border text-foreground/80 hover:bg-muted",
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  onChange={() => toggle(l.key)}
                />
                {on ? <CheckCircle2 className="size-3.5" aria-hidden /> : null}
                {l.title}
              </label>
            );
          })}
        </div>
      </fieldset>
    ) : null;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-medium text-foreground">
        Note
        <textarea
          className={cn(input, "min-h-24 py-2")}
          value={note}
          maxLength={1000}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Leaflets to share (up to 5, {picked.length} chosen)
      </p>
      {group("Your leaflets", mine)}
      {group("Leaflet library", library)}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || note.trim().length < 10}
          className="uv-btn-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
        >
          <Send className="size-4" aria-hidden />
          Send to {results.thankYou.recipients}{" "}
          {results.thankYou.recipients === 1 ? "person" : "people"}
        </button>
        <span className="text-xs text-muted-foreground">
          Goes to account holders who came, with a short feedback form. It can
          be sent once.
        </span>
      </div>
      {error ? <p className="text-sm text-hue-rose">{error}</p> : null}
    </form>
  );
}

export function EventResults({
  apiBase,
  backHref,
  initial,
}: {
  apiBase: string;
  backHref: string;
  initial: Results;
}) {
  const [r, setR] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const e = r.event;
  const stats: Array<{
    label: string;
    value: number;
    icon: typeof Star;
    hue: Hue;
  }> = [
    {
      label: "Booked",
      value: r.totals.booked,
      icon: ClipboardList,
      hue: "teal",
    },
    { label: "Came", value: r.totals.came, icon: UserCheck, hue: "mint" },
    {
      label: "Did not come",
      value: r.totals.noShows,
      icon: UserX,
      hue: "lavender",
    },
    {
      label: "Walk-ins",
      value: r.totals.walkIns,
      icon: Footprints,
      hue: "peach",
    },
    {
      label: "Readings",
      value: r.totals.readings,
      icon: HeartPulse,
      hue: "sky",
    },
    {
      label: "Follow-up",
      value: r.totals.followUp,
      icon: Activity,
      hue: "amber",
    },
  ];
  const flagTiles: Array<{
    label: string;
    value: number;
    icon: typeof Star;
    hue: Hue;
  }> = [
    {
      label: "BP outside the usual range",
      value: r.flags.bp,
      icon: HeartPulse,
      hue: "rose",
    },
    {
      label: "Sugar outside the usual range",
      value: r.flags.sugar,
      icon: Droplet,
      hue: "sky",
    },
    {
      label: "Weight outside the healthy range",
      value: r.flags.bmi,
      icon: Scale,
      hue: "lavender",
    },
  ];
  const toCall = r.callBack.filter((c) => c.callStatus === "to_call").length;
  const fb = r.feedback;
  const maxStar = Math.max(1, ...fb.stars);

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All events
      </Link>
      <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
        <KindTile kind={e.kind} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="font-heading text-lg font-semibold leading-snug">
            {e.title}
          </h2>
          <p className="text-sm text-foreground/80">{e.whenLabel}</p>
          <p className="text-sm text-muted-foreground">{e.venue}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {e.status === "cancelled" ? (
              <Chip hue="grey">Cancelled</Chip>
            ) : e.ended ? (
              <Chip hue="mint">Finished</Chip>
            ) : e.started ? (
              <Chip hue="sky">On now</Chip>
            ) : (
              <Chip hue="lavender">Not started yet</Chip>
            )}
            {e.sessionCount > 1 ? (
              <Chip hue="teal">{e.sessionCount} sessions</Chip>
            ) : null}
          </div>
        </div>
      </div>

      {message ? (
        <p
          className="flex items-center gap-2 rounded-2xl bg-hue-mint-soft px-4 py-2.5 text-sm text-hue-mint"
          role="status"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          {message}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((s) => (
          <div
            key={s.label}
            className={cn(
              "flex items-center gap-2.5 rounded-2xl px-3 py-2.5",
              HUE_TILE[s.hue],
            )}
          >
            <s.icon className="size-5 shrink-0" aria-hidden />
            <div className="flex min-w-0 flex-col">
              <span className="text-lg font-semibold tabular-nums leading-tight">
                {s.value}
              </span>
              <span className="truncate text-xs">{s.label}</span>
            </div>
          </div>
        ))}
      </div>

      {r.totals.readings ? (
        <Section title="Readings" icon={HeartPulse} hue="sky">
          <div className="grid gap-2 sm:grid-cols-3">
            {flagTiles.map((f) => (
              <div
                key={f.label}
                className="flex items-center gap-3 rounded-2xl border border-border bg-background p-3"
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl",
                    HUE_TILE[f.hue],
                  )}
                >
                  <f.icon className="size-4.5" aria-hidden />
                </span>
                <div className="flex flex-col">
                  <span className="text-lg font-semibold tabular-nums leading-tight">
                    {f.value}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {f.label}
                  </span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {r.totals.savedToRecord} of {r.totals.readings} saved to the
            person&apos;s health record with their agreement.
          </p>
        </Section>
      ) : null}

      {e.sessionCount > 1 ? (
        <Section title="Attendance by session" icon={UserCheck} hue="mint">
          <ul className="flex flex-col gap-2">
            {r.sessions.map((s, i) => (
              <li key={i} className="flex items-center gap-3 text-sm">
                <span className="w-44 shrink-0 text-foreground/80">
                  {s.label}
                </span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-hue-mint"
                    style={{
                      width: `${r.totals.came ? Math.round((s.came / Math.max(r.totals.came, 1)) * 100) : 0}%`,
                    }}
                  />
                </span>
                <span className="w-10 text-right tabular-nums">{s.came}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section
        title={`Call-back list${r.callBack.length ? ` · ${toCall} to call` : ""}`}
        icon={Phone}
        hue="amber"
        action={
          r.callBack.length ? (
            <a
              href={`${apiBase}/call-back`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
            >
              <Download className="size-4" aria-hidden />
              Download CSV
            </a>
          ) : null
        }
      >
        {r.callBack.length ? (
          <DataList
            listId="event-call-back"
            label="Call-back list"
            columns={CALL_COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={r.callBack.map((c) => ({
              id: c.signupId,
              cells: {
                name: { v: c.name },
                age: { v: c.age },
                phone: { v: c.phone },
                reading: { v: c.reading },
                why: { v: c.flags.map((x) => x.label).join(", ") },
                status: { v: c.callStatusLabel },
                note: { v: c.callNote },
                record: { v: c.savedToRecord ? "Saved" : "Not saved" },
              },
              card: (
                <CallRow
                  row={c}
                  statuses={r.callStatuses}
                  apiBase={apiBase}
                  onSaved={(n) => {
                    setR((x) => ({
                      ...x,
                      callBack: x.callBack.map((y) => (y.signupId === n.signupId ? n : y)),
                    }));
                    setMessage(`Saved: ${n.name}, ${n.callStatusLabel.toLowerCase()}.`);
                  }}
                />
              ),
            }))}
          />
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Info className="size-4 shrink-0" aria-hidden />
            Nobody to call back. People whose readings are outside the usual
            range appear here.
          </p>
        )}
      </Section>

      <Section
        title="Thank-you and leaflets"
        icon={MessageSquareHeart}
        hue="lavender"
      >
        {r.thankYou.sent ? (
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-2 text-sm text-hue-mint">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              Sent on {r.thankYou.sentOn} to {r.thankYou.recipients}{" "}
              {r.thankYou.recipients === 1 ? "person" : "people"}.
            </p>
            <p className="whitespace-pre-line rounded-2xl bg-muted/60 p-3 text-sm text-foreground/90">
              {r.thankYou.note}
            </p>
            {r.thankYou.leaflets.length ? (
              <div className="flex flex-wrap gap-1.5">
                {r.thankYou.leaflets.map((l) => (
                  <Chip key={l.key} hue="teal">
                    {l.title}
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        ) : r.canThank ? (
          <ThankYouForm
            results={r}
            apiBase={apiBase}
            onSent={(n) => {
              setR(n);
              setMessage(
                `Thank-you sent to ${n.thankYou.recipients} ${n.thankYou.recipients === 1 ? "person" : "people"}.`,
              );
            }}
          />
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Info className="size-4 shrink-0" aria-hidden />
            {e.status !== "published"
              ? "A thank-you can be sent for published events."
              : "You can send a thank-you once the event has started."}
          </p>
        )}
      </Section>

      <Section title="Feedback" icon={Star} hue="amber">
        {fb.count ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl font-semibold tabular-nums">
                  {fb.average?.toFixed(1)}
                </span>
                <div className="flex flex-col gap-0.5">
                  <Stars value={fb.average ?? 0} />
                  <span className="text-xs text-muted-foreground">
                    {fb.count} {fb.count === 1 ? "rating" : "ratings"}
                  </span>
                </div>
              </div>
              {fb.recommendPct != null ? (
                <Chip hue="mint">
                  <ThumbsUp className="size-3.5" aria-hidden />
                  {fb.recommendPct}% would recommend it
                </Chip>
              ) : null}
            </div>
            <ul className="flex max-w-md flex-col gap-1">
              {[5, 4, 3, 2, 1].map((n) => (
                <li key={n} className="flex items-center gap-2 text-xs">
                  <span className="w-8 tabular-nums text-muted-foreground">
                    {n} ★
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-hue-amber"
                      style={{
                        width: `${Math.round(((fb.stars[n - 1] ?? 0) / maxStar) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="w-6 text-right tabular-nums">
                    {fb.stars[n - 1]}
                  </span>
                </li>
              ))}
            </ul>
            {fb.comments.length ? (
              <DataList
                listId="event-feedback"
                label="Feedback comments"
                columns={COMMENT_COLUMNS}
                cardsClassName="flex flex-col gap-2"
                rows={fb.comments.map((c, i) => ({
                  id: String(i),
                  cells: {
                    rating: { v: c.rating },
                    comment: { v: c.comment },
                    date: { v: c.date, sort: c.date.split("/").reverse().join("-") },
                    recommend: { v: c.recommend == null ? null : c.recommend ? "Yes" : "No" },
                  },
                  card: (
                    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-background p-3">
                      <div className="flex items-center gap-2">
                        <Stars value={c.rating} size="size-3.5" />
                        <span className="text-xs text-muted-foreground">{c.date}</span>
                      </div>
                      <p className="text-sm text-foreground/90">{c.comment}</p>
                    </div>
                  ),
                }))}
              />
            ) : null}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Info className="size-4 shrink-0" aria-hidden />
            No feedback yet. People who came can rate the event from their
            bookings for 30 days.
          </p>
        )}
      </Section>
    </div>
  );
}
