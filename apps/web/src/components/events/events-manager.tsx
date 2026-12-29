"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  Megaphone,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import type {
  EventKind,
  HostEventView,
  HostSignupView,
} from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { Chip, KIND_HUE, KindTile, TOPIC_HUE, feeLabel } from "./event-bits";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const SIGNUP_COLUMNS: DataListColumn[] = [
  { id: "no", header: "No.", align: "right" },
  { id: "name", header: "Name" },
  { id: "by", header: "Booked by" },
  { id: "phone", header: "Mobile" },
  { id: "status", header: "Status" },
  { id: "code", header: "Code" },
];

const EVENT_COLUMNS: DataListColumn[] = [
  { id: "title", header: "Event" },
  { id: "kind", header: "Type" },
  { id: "topic", header: "Topic" },
  { id: "when", header: "When" },
  { id: "venue", header: "Venue" },
  { id: "fee", header: "Fee (₹)", align: "right" },
  { id: "booked", header: "Booked", align: "right" },
  { id: "seats", header: "Places", align: "right" },
  { id: "waitlist", header: "Waitlist", align: "right" },
  { id: "status", header: "Status" },
];

type Option = { key: string; label: string };
type Branch = {
  id: string;
  name: string;
  city: string;
  address: string;
  mapUrl: string | null;
};

type SessionDraft = {
  id?: string;
  date: string;
  start: string;
  end: string;
  topic: string;
};
type Draft = {
  kind: EventKind;
  topic: string;
  title: string;
  summary: string;
  details: string;
  audience: string;
  language: string;
  clinicBranchId: string;
  venue: string;
  city: string;
  mapUrl: string;
  seats: string;
  feeInr: string;
  sessions: SessionDraft[];
};

const IST = 5.5 * 3_600_000;
function istParts(iso: string) {
  const d = new Date(new Date(iso).getTime() + IST).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
}

export type EventPreset = {
  kind: EventKind;
  topic: string;
  title: string;
  summary: string;
  details: string;
  audience: string;
};

function toDraft(
  e: HostEventView | null,
  branches: Branch[],
  preset?: EventPreset | null,
): Draft {
  if (!e) {
    const b = branches[0];
    const day = istParts(
      new Date(Date.now() + 7 * 86_400_000).toISOString(),
    ).date;
    return {
      kind: "camp",
      topic: "general",
      title: "",
      summary: "",
      details: "",
      audience: "",
      language: "",
      clinicBranchId: b?.id ?? "",
      venue: b ? `${b.name}, ${b.address}` : "",
      city: b?.city ?? "",
      mapUrl: b?.mapUrl ?? "",
      seats: "40",
      feeInr: "0",
      sessions: [{ date: day, start: "09:00", end: "13:00", topic: "" }],
      ...(preset ?? {}),
    };
  }
  return {
    kind: e.kind,
    topic: e.topic,
    title: e.title,
    summary: e.summary,
    details: e.details,
    audience: e.audience ?? "",
    language: e.language ?? "",
    clinicBranchId: e.clinicBranchId ?? "",
    venue: e.venue,
    city: e.city,
    mapUrl: e.mapUrl ?? "",
    seats: String(e.seats),
    feeInr: String(e.feeInr),
    sessions: e.sessions.map((s) => ({
      id: s.id,
      date: istParts(s.startsAt).date,
      start: istParts(s.startsAt).time,
      end: istParts(s.endsAt).time,
      topic: s.topic ?? "",
    })),
  };
}

async function send(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers:
      body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  > & { message?: string };
  if (!res.ok)
    throw new Error(json.message || "Something went wrong. Please try again.");
  return json;
}

const input =
  "h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40";
const label = "flex flex-col gap-1 text-sm font-medium text-foreground";

function Editor({
  apiBase,
  event,
  kinds,
  topics,
  branches,
  onSaved,
  onClose,
  preset,
}: {
  apiBase: string;
  event: HostEventView | null;
  preset?: EventPreset | null;
  kinds: Option[];
  topics: Option[];
  branches: Branch[];
  onSaved: (e: HostEventView) => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<Draft>(() => toDraft(event, branches, preset));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setD((x) => ({ ...x, [k]: v }));
  const setSession = (i: number, patch: Partial<SessionDraft>) =>
    setD((x) => ({
      ...x,
      sessions: x.sessions.map((s, j) => (j === i ? { ...s, ...patch } : s)),
    }));

  const pickBranch = (id: string) => {
    const b = branches.find((x) => x.id === id);
    setD((x) => ({
      ...x,
      clinicBranchId: id,
      ...(b
        ? {
            venue: `${b.name}, ${b.address}`,
            city: b.city,
            mapUrl: b.mapUrl ?? "",
          }
        : {}),
    }));
  };

  const addSession = () =>
    setD((x) => {
      const last = x.sessions[x.sessions.length - 1]!;
      const next = new Date(`${last.date}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 7);
      return {
        ...x,
        sessions: [
          ...x.sessions,
          {
            date: next.toISOString().slice(0, 10),
            start: last.start,
            end: last.end,
            topic: "",
          },
        ],
      };
    });

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = {
        kind: d.kind,
        topic: d.topic,
        title: d.title,
        summary: d.summary,
        details: d.details,
        audience: d.audience,
        language: d.language,
        clinicBranchId: d.clinicBranchId || null,
        venue: d.venue,
        city: d.city,
        mapUrl: d.mapUrl,
        seats: Number(d.seats),
        feeInr: Number(d.feeInr || 0),
        sessions: (d.kind === "class"
          ? d.sessions
          : d.sessions.slice(0, 1)
        ).map((s) => ({
          id: s.id,
          startsAt: `${s.date}T${s.start}:00+05:30`,
          endsAt: `${s.date}T${s.end}:00+05:30`,
          topic: s.topic,
        })),
      };
      const r = event
        ? await send("PATCH", `${apiBase}/${event.id}`, body)
        : await send("POST", apiBase, body);
      onSaved(r.event as HostEventView);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sessions = d.kind === "class" ? d.sessions : d.sessions.slice(0, 1);

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-brand/30 bg-card p-5">
      <h3 className="font-heading text-lg font-semibold">
        {event ? "Edit event" : "New event"}
      </h3>
      <div
        className="flex flex-wrap gap-2"
        role="radiogroup"
        aria-label="Kind of event"
      >
        {kinds.map((k) => (
          <button
            key={k.key}
            type="button"
            role="radio"
            aria-checked={d.kind === k.key}
            onClick={() => set("kind", k.key as EventKind)}
            className={cn(
              "flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-medium",
              d.kind === k.key
                ? cn(
                    "border-transparent",
                    HUE_TILE[KIND_HUE[k.key as EventKind]],
                  )
                : "border-border text-muted-foreground",
            )}
          >
            <KindTile
              kind={k.key as EventKind}
              className="size-7 rounded-lg [&_svg]:size-4"
            />
            {k.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={cn(label, "sm:col-span-2")}>
          Title
          <input
            className={input}
            value={d.title}
            maxLength={100}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Free diabetes screening camp"
          />
        </label>
        <label className={label}>
          Topic
          <select
            className={input}
            value={d.topic}
            onChange={(e) => set("topic", e.target.value)}
          >
            {topics.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Who it is for{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
          <input
            className={input}
            value={d.audience}
            maxLength={120}
            onChange={(e) => set("audience", e.target.value)}
            placeholder="Adults over 30"
          />
        </label>
        <label className={cn(label, "sm:col-span-2")}>
          Short line for the card
          <input
            className={input}
            value={d.summary}
            maxLength={160}
            onChange={(e) => set("summary", e.target.value)}
            placeholder="Free sugar and BP check with advice from a doctor"
          />
        </label>
        <label className={cn(label, "sm:col-span-2")}>
          What happens
          <textarea
            className={cn(input, "h-28 py-2")}
            value={d.details}
            maxLength={3000}
            onChange={(e) => set("details", e.target.value)}
            placeholder="What people get, what to bring, whether to come fasting, how long it takes."
          />
        </label>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">
          {d.kind === "class" ? "Sessions" : "Date and time"}
        </legend>
        {sessions.map((s, i) => (
          <div
            key={i}
            className="grid grid-cols-2 gap-2 rounded-2xl bg-muted/50 p-3 sm:grid-cols-[1.2fr_1fr_1fr_2fr_auto]"
          >
            <label className={cn(label, "col-span-2 sm:col-span-1")}>
              {d.kind === "class" ? `Session ${i + 1} date` : "Date"}
              <DateField
                value={s.date}
                onChange={(date) => setSession(i, { date })}
                aria-label={
                  d.kind === "class" ? `Session ${i + 1} date` : "Date"
                }
              />
            </label>
            <label className={label}>
              Starts
              <input
                type="time"
                className={input}
                value={s.start}
                onChange={(e) => setSession(i, { start: e.target.value })}
              />
            </label>
            <label className={label}>
              Ends
              <input
                type="time"
                className={input}
                value={s.end}
                onChange={(e) => setSession(i, { end: e.target.value })}
              />
            </label>
            {d.kind === "class" ? (
              <>
                <label className={cn(label, "col-span-2 sm:col-span-1")}>
                  Topic{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                  <input
                    className={input}
                    value={s.topic}
                    maxLength={120}
                    onChange={(e) => setSession(i, { topic: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  disabled={sessions.length === 1}
                  onClick={() =>
                    setD((x) => ({
                      ...x,
                      sessions: x.sessions.filter((_, j) => j !== i),
                    }))
                  }
                  aria-label={`Remove session ${i + 1}`}
                  className="col-span-2 flex h-10 items-center justify-center self-end rounded-xl text-muted-foreground hover:bg-card hover:text-foreground disabled:opacity-30 sm:col-span-1 sm:w-10"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </>
            ) : null}
          </div>
        ))}
        {d.kind === "class" && d.sessions.length < 12 ? (
          <button
            type="button"
            onClick={addSession}
            className="flex w-fit items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-brand hover:bg-muted"
          >
            <Plus className="size-4" aria-hidden />
            Add a session (a week later)
          </button>
        ) : null}
        <p className="text-xs text-muted-foreground">Times are India time.</p>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        {branches.length ? (
          <label className={cn(label, "sm:col-span-2")}>
            Branch
            <select
              className={input}
              value={d.clinicBranchId}
              onChange={(e) => pickBranch(e.target.value)}
            >
              <option value="">Somewhere else</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}, {b.city}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className={cn(label, "sm:col-span-2")}>
          Place
          <input
            className={input}
            value={d.venue}
            maxLength={200}
            onChange={(e) => set("venue", e.target.value)}
            placeholder="Community hall, MG Road"
          />
        </label>
        <label className={label}>
          City
          <input
            className={input}
            value={d.city}
            maxLength={60}
            onChange={(e) => set("city", e.target.value)}
          />
        </label>
        <label className={label}>
          Map link{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
          <input
            className={input}
            value={d.mapUrl}
            maxLength={500}
            onChange={(e) => set("mapUrl", e.target.value)}
            placeholder="https://maps.google.com/…"
          />
        </label>
        <label className={label}>
          Seats
          <input
            type="number"
            min={1}
            max={2000}
            className={input}
            value={d.seats}
            onChange={(e) => set("seats", e.target.value)}
          />
        </label>
        <label className={label}>
          Fee in ₹{" "}
          <span className="font-normal text-muted-foreground">
            (0 for free, paid at the venue)
          </span>
          <input
            type="number"
            min={0}
            className={input}
            value={d.feeInr}
            onChange={(e) => set("feeInr", e.target.value)}
          />
        </label>
        <label className={cn(label, "sm:col-span-2")}>
          Language{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
          <input
            className={input}
            value={d.language}
            maxLength={60}
            onChange={(e) => set("language", e.target.value)}
            placeholder="Hindi and English"
          />
        </label>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-hue-rose-soft px-3 py-2 text-sm text-hue-rose"
        >
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="uv-btn-primary h-10 rounded-xl px-5 text-sm font-semibold disabled:opacity-50"
        >
          {busy ? "Saving…" : event ? "Save changes" : "Save as draft"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-10 rounded-xl px-4 text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          Close
        </button>
      </div>
      {!event ? (
        <p className="text-xs text-muted-foreground">
          Patients see the event only after you publish it.
        </p>
      ) : null}
    </div>
  );
}

function Signups({ apiBase, eventId }: { apiBase: string; eventId: string }) {
  const [rows, setRows] = useState<HostSignupView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    send("GET", `${apiBase}/${eventId}/signups`)
      .then((r) => live && setRows(r.signups as HostSignupView[]))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [apiBase, eventId]);
  if (error) return <p className="text-sm text-hue-rose">{error}</p>;
  if (!rows) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!rows.length)
    return (
      <p className="text-sm text-muted-foreground">No one has booked yet.</p>
    );
  let n = 0;
    let w = 0;
  const places = new Map(
    rows.map((s) => [s.id, s.status === "confirmed" ? String(++n) : s.status === "waitlist" ? `W${++w}` : "–"]),
  );
  return (
    <DataList
      listId="event-signups"
      label="Bookings"
      columns={SIGNUP_COLUMNS}
      cardsClassName="flex flex-col divide-y divide-border/70"
      rows={rows.map((s) => ({
        id: s.id,
        cells: {
          no: { v: s.status === "cancelled" ? null : places.get(s.id), sort: rows.indexOf(s) },
          name: { v: s.attendeeName },
          by: { v: s.bookedBy },
          phone: {
            v: s.phone,
            node: s.phone ? (
              <a href={`tel:${s.phone}`} className="hover:text-brand">
                {s.phone}
              </a>
            ) : undefined,
          },
          status: { v: s.status === "confirmed" ? "Booked" : s.status === "waitlist" ? "Waitlist" : "Cancelled" },
          code: { v: s.code, node: <span className="font-mono text-xs">{s.code}</span> },
        },
        card: (
          <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm", s.status === "cancelled" && "opacity-60")}>
            <span className="w-6 text-right text-xs tabular-nums text-muted-foreground">{places.get(s.id)}</span>
            <span className="min-w-0 flex-1 font-medium text-foreground">
              {s.attendeeName}
              {s.bookedBy ? <span className="font-normal text-muted-foreground"> · booked by {s.bookedBy}</span> : null}
            </span>
            {s.phone ? (
              <a href={`tel:${s.phone}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                <Phone className="size-3.5 text-hue-teal" aria-hidden />
                {s.phone}
              </a>
            ) : null}
            <Chip hue={s.status === "confirmed" ? "mint" : s.status === "waitlist" ? "amber" : "grey"}>
              {s.status === "confirmed" ? "Booked" : s.status === "waitlist" ? "Waitlist" : "Cancelled"}
            </Chip>
            <span className="font-mono text-xs text-muted-foreground">{s.code}</span>
          </div>
        ),
      }))}
    />
  );
}

const eventCells = (e: HostEventView) => ({
  title: { v: e.title },
  kind: { v: e.kindLabel },
  topic: { v: e.topicLabel },
  when: { v: e.whenLabel, sort: e.startsAt },
  venue: { v: `${e.venue}, ${e.city}` },
  fee: { v: e.feeInr, node: feeLabel(e.feeInr) },
  booked: { v: e.confirmed },
  seats: { v: e.seats },
  waitlist: { v: e.waitlist },
  status: { v: e.status === "cancelled" ? "Cancelled" : e.ended ? "Ended" : e.status === "draft" ? "Draft" : "Published" },
});

function EventRow({
  apiBase,
  e,
  onEdit,
  onChange,
}: {
  apiBase: string;
  e: HostEventView;
  onEdit: () => void;
  onChange: (e: HostEventView) => void;
}) {
  const [showSignups, setShowSignups] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = !e.ended && e.status !== "cancelled";

  const act = async (body: { action: "publish" | "cancel"; note?: string }) => {
    setBusy(true);
    setError(null);
    try {
      const r = await send("POST", `${apiBase}/${e.id}/status`, body);
      onChange(r.event as HostEventView);
      setCancelling(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const status =
    e.status === "cancelled"
      ? { hue: "grey" as const, text: "Cancelled" }
      : e.ended
        ? { hue: "grey" as const, text: "Ended" }
        : e.status === "draft"
          ? { hue: "amber" as const, text: "Draft · only you can see it" }
          : { hue: "mint" as const, text: "Published" };

  return (
        <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5">
      <div className="flex items-start gap-3">
        <KindTile kind={e.kind} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap gap-1.5">
            <Chip hue={status.hue}>{status.text}</Chip>
            <Chip hue={TOPIC_HUE[e.topic]}>{e.topicLabel}</Chip>
            <Chip hue={e.feeInr ? "peach" : "teal"}>{feeLabel(e.feeInr)}</Chip>
          </div>
          <h3 className="font-semibold leading-snug text-foreground">
            {e.title}
          </h3>
          <p className="text-sm text-foreground/80">{e.whenLabel}</p>
          <p className="text-sm text-muted-foreground">
            {e.venue}, {e.city}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          {
            label: "Booked",
            value: `${e.confirmed} / ${e.seats}`,
            hue: "mint" as const,
          },
          {
            label: "Places left",
            value: String(e.seatsLeft),
            hue: "sky" as const,
          },
          {
            label: "Waitlist",
            value: String(e.waitlist),
            hue: "amber" as const,
          },
        ].map((k) => (
          <div
            key={k.label}
            className={cn(
              "flex items-center gap-2 rounded-2xl px-3 py-2",
              HUE_TILE[k.hue],
            )}
          >
            <Users className="size-4 shrink-0" aria-hidden />
            <div className="flex min-w-0 flex-col">
              <span className="text-base font-semibold tabular-nums leading-tight">
                {k.value}
              </span>
              <span className="truncate text-xs">{k.label}</span>
            </div>
          </div>
        ))}
      </div>
      {e.status === "cancelled" && e.cancelNote ? (
        <p className="text-sm text-muted-foreground">
          Note sent: {e.cancelNote}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {live && e.status === "draft" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void act({ action: "publish" })}
            className="uv-btn-primary h-9 gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
          >
            <Megaphone className="size-4" aria-hidden />
            Publish
          </button>
        ) : null}
        {live ? (
          <button
            type="button"
            onClick={onEdit}
            className="flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium hover:bg-muted"
          >
            <Pencil className="size-4 text-hue-lavender" aria-hidden />
            Edit
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setShowSignups((s) => !s)}
          aria-expanded={showSignups}
          className="flex h-9 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium hover:bg-muted"
        >
          <Users className="size-4 text-hue-teal" aria-hidden />
          Who booked
          {showSignups ? (
            <ChevronUp className="size-4" aria-hidden />
          ) : (
            <ChevronDown className="size-4" aria-hidden />
          )}
        </button>
        {e.status === "published" ? (
          <Link
            href={`${apiBase.includes("/doctors/") ? "/doctor" : "/clinic"}/events/${encodeURIComponent(e.id)}/desk`}
            className="flex h-9 items-center gap-2 rounded-xl bg-hue-mint-soft px-3 text-sm font-semibold text-hue-mint hover:opacity-90"
          >
            <ClipboardCheck className="size-4" aria-hidden />
            Camp desk
          </Link>
        ) : null}
        {e.status === "published" && e.started ? (
          <Link
            href={`${apiBase.includes("/doctors/") ? "/doctor" : "/clinic"}/events/${encodeURIComponent(e.id)}/results`}
            className="flex h-9 items-center gap-2 rounded-xl bg-hue-lavender-soft px-3 text-sm font-semibold text-hue-lavender hover:opacity-90"
          >
            <BarChart3 className="size-4" aria-hidden />
            Results
          </Link>
        ) : null}
        {e.status !== "draft" ? (
          <Link
            href={e.publicPath}
            target="_blank"
            className="flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium text-brand hover:bg-muted"
          >
            <ExternalLink className="size-4" aria-hidden />
            Public page
          </Link>
        ) : null}
        {live ? (
          <button
            type="button"
            onClick={() => setCancelling((c) => !c)}
            className="flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <XCircle className="size-4" aria-hidden />
            Cancel event
          </button>
        ) : null}
      </div>
      {cancelling ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-hue-amber-soft p-3">
          <label className={label}>
            Note for people who booked{" "}
            <span className="font-normal text-muted-foreground">
              (optional)
            </span>
            <textarea
              className={cn(input, "h-20 py-2")}
              maxLength={300}
              value={note}
              onChange={(ev) => setNote(ev.target.value)}
              placeholder="We are moving this camp to next month. We will let you know the new date."
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ action: "cancel", note })}
              className="h-9 rounded-xl bg-hue-rose px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy
                ? "Cancelling…"
                : `Cancel and tell ${e.confirmed + e.waitlist} ${e.confirmed + e.waitlist === 1 ? "person" : "people"}`}
            </button>
            <button
              type="button"
              onClick={() => setCancelling(false)}
              className="h-9 rounded-xl px-3 text-sm font-medium hover:bg-card"
            >
              Keep the event
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-hue-rose-soft px-3 py-2 text-sm text-hue-rose"
        >
          {error}
        </p>
      ) : null}
      {showSignups ? (
        <div className="rounded-2xl border border-border/70 p-3">
          <Signups
            apiBase={apiBase}
            eventId={e.id}
            key={`${e.confirmed}-${e.waitlist}`}
          />
        </div>
      ) : null}
        </div>
  );
}

/** Plan K1: a doctor's or clinic's health camps, talks and classes. */
export function EventsManager({
  apiBase,
  approved,
  initialUpcoming,
  past,
  kinds,
  topics,
  branches,
  preset,
}: {
  apiBase: string;
  approved: boolean;
  /** Plan N2: open the new-event form filled from a template. */
  preset?: EventPreset | null;
  initialUpcoming: HostEventView[];
  past: HostEventView[];
  kinds: Option[];
  topics: Option[];
  branches: Branch[];
}) {
  const [events, setEvents] = useState(initialUpcoming);
  const [editing, setEditing] = useState<string | "new" | null>(
    preset ? "new" : null,
  );
  const upsert = (e: HostEventView) =>
    setEvents((l) =>
      l.some((x) => x.id === e.id)
        ? l.map((x) => (x.id === e.id ? e : x))
        : [...l, e].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    );

  return (
    <div className="flex flex-col gap-4">
      {!approved ? (
        <p className="rounded-2xl bg-hue-amber-soft px-4 py-3 text-sm text-foreground">
          You can prepare events now. Publishing opens once your profile is
          approved.
        </p>
      ) : null}
      {editing === "new" ? (
        <Editor
          apiBase={apiBase}
          event={null}
          preset={preset}
          kinds={kinds}
          topics={topics}
          branches={branches}
          onSaved={(e) => {
            upsert(e);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="uv-btn-primary h-11 w-fit gap-2 rounded-xl px-5 text-sm font-semibold"
        >
          <CalendarPlus className="size-4" aria-hidden />
          New camp, talk or class
        </button>
      )}
      <section
        aria-labelledby="upcoming-events"
        className="flex flex-col gap-3"
      >
        <h2 id="upcoming-events" className="font-heading text-lg font-semibold">
          Upcoming
        </h2>
        {events.length ? (
          <DataList
            listId="events-upcoming"
            label="Upcoming events"
            columns={EVENT_COLUMNS}
            rows={events.map((e) => ({
              id: e.id,
              cells: eventCells(e),
              card:
                editing === e.id ? (
                  <Editor
                    apiBase={apiBase}
                    event={e}
                    kinds={kinds}
                    topics={topics}
                    branches={branches}
                    onSaved={(n) => {
                      upsert(n);
                      setEditing(null);
                    }}
                    onClose={() => setEditing(null)}
                  />
                ) : (
                  <EventRow apiBase={apiBase} e={e} onEdit={() => setEditing(e.id)} onChange={upsert} />
                ),
            }))}
          />
        ) : (
          <div className="flex items-start gap-3 rounded-3xl border border-dashed border-border bg-card p-5">
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-2xl",
                HUE_TILE.sky,
              )}
            >
              <CalendarPlus className="size-5" aria-hidden />
            </span>
            <p className="text-sm text-muted-foreground">
              No upcoming events. A free screening camp or a short health talk
              is a friendly way for new patients to meet you.
            </p>
          </div>
        )}
      </section>
      {past.length ? (
        <section aria-labelledby="past-events" className="flex flex-col gap-3">
          <h2 id="past-events" className="font-heading text-lg font-semibold">
            Past
          </h2>
          <DataList
            listId="events-past"
            label="Past events"
            columns={EVENT_COLUMNS}
            rows={past.map((e) => ({
              id: e.id,
              cells: eventCells(e),
              card: <EventRow apiBase={apiBase} e={e} onEdit={() => undefined} onChange={() => undefined} />,
            }))}
          />
        </section>
      ) : null}
    </div>
  );
}
