"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Eye, Link2, Share2, Trash2, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { HUE_TILE, hueAt } from "@/lib/hues";
import {
  TYPE_META,
  TimelineRow,
  VitalCards,
  type LatestVital,
  type TimelineEntry,
  type TimelineType,
} from "@/components/timeline/timeline-list";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDate, formatDateTime } from "@/lib/format-ist";

type Person = { key: string; name: string; relation: string };

type Timeline = {
  person: { key: string; name: string; relationship: string; age: number | null };
  latestVitals: LatestVital[];
  items: TimelineEntry[];
  months: number;
  hasOlder: boolean;
};

type ShareLink = {
  id: string;
  personKey: string;
  personName: string;
  label: string | null;
  expiresAt: string;
  createdAt: string;
  viewCount: number;
  lastViewedAt: string | null;
  state: "active" | "expired" | "revoked";
};

const EXPIRY = [
  { value: "24h", label: "24 hours" },
  { value: "3d", label: "3 days" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
];

function when(iso: string) {
  return formatDateTime(iso);
}

async function errorOf(res: Response | null) {
  if (!res) return "Couldn't reach DoctorX. Try again.";
  const j = (await res.json().catch(() => null)) as { message?: string } | null;
  return j?.message ?? "Something went wrong. Try again.";
}

function SharePanel({ person, people }: { person: Person; people: Person[] }) {
  const [links, setLinks] = useState<ShareLink[] | null>(null);
  const [open, setOpen] = useState(false);
  const [expiry, setExpiry] = useState("7d");
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/me/share-links", { cache: "no-store" }).catch(() => null);
    // Medicine-list links (Plan E3) are managed on the Medicines page.
    if (res?.ok)
      setLinks(((await res.json()) as { results: (ShareLink & { kind?: string })[] }).results.filter((l) => l.kind !== "medicines"));
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  async function create() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/me/share-links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ member: person.key, expiry, label }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setError(await errorOf(res));
      return;
    }
    const j = (await res.json()) as { token: string };
    setFresh(`${window.location.origin}/share/health/${j.token}`);
    setCopied(false);
    setLabel("");
    setOpen(false);
    await load();
  }

  async function revoke(id: string) {
    const res = await fetch(`/api/v1/me/share-links/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) setError(await errorOf(res));
    await load();
  }

  const active = (links ?? []).filter((l) => l.state === "active");

  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`grid size-8 place-items-center rounded-lg ${HUE_TILE.lavender}`}>
            <Share2 className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Share with a doctor</h2>
            <p className="text-xs text-muted-foreground">A read-only link to {person.key === "self" ? "your" : `${person.name}'s`} timeline that expires.</p>
          </div>
        </div>
        {!open ? (
          <button type="button" className="uv-btn-secondary h-9 text-sm" onClick={() => setOpen(true)}>
            <Link2 className="size-4" aria-hidden />
            Create link
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="grid gap-2 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Label (optional)</span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value.slice(0, 60))}
              maxLength={60}
              placeholder="For Dr Rao"
              className="uv-input h-9 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium">Link works for</span>
            <select value={expiry} onChange={(e) => setExpiry(e.target.value)} className="uv-input h-9 text-sm">
              {EXPIRY.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void create()} className="uv-btn-primary h-9 text-sm">
              Create
            </button>
            <button type="button" className="uv-btn-ghost h-9 text-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {fresh ? (
        <div className="flex flex-col gap-1.5 rounded-xl border border-hue-mint/40 bg-hue-mint-soft/50 p-3">
          <p className="text-xs font-medium">Copy this link now. For your privacy it won&apos;t be shown again.</p>
          <div className="flex gap-2">
            <input readOnly value={fresh} className="uv-input h-9 min-w-0 flex-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <button
              type="button"
              className="uv-btn-primary h-9 text-sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(fresh);
                  setCopied(true);
                } catch {
                  /* clipboard blocked: the field is selectable */
                }
              }}
            >
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      ) : null}

      {active.length ? (
        <ul className="flex flex-col gap-1.5">
          {active.map((l) => {
            const i = people.findIndex((p) => p.key === l.personKey);
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                <Badge tone={hueAt(Math.max(0, i))}>{l.personKey === "self" ? "Me" : l.personName}</Badge>
                <span className="min-w-0 flex-1 truncate">{l.label || "Share link"}</span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Eye className="size-3.5" aria-hidden />
                  {l.viewCount} {l.viewCount === 1 ? "view" : "views"}
                </span>
                <span className="text-xs text-muted-foreground">Until {when(l.expiresAt)}</span>
                <button
                  type="button"
                  onClick={() => void revoke(l.id)}
                  className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  Revoke
                </button>
              </li>
            );
          })}
        </ul>
      ) : links ? (
        <p className="text-xs text-muted-foreground">No active links. You can have up to 10 at a time.</p>
      ) : null}
    </section>
  );
}

export function TimelineBoard({ people }: { people: Person[] }) {
  const [personKey, setPersonKey] = useState(people[0]?.key ?? "self");
  const [months, setMonths] = useState(24);
  const [data, setData] = useState<Timeline | null>(null);
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState<Set<TimelineType>>(new Set());

  const load = useCallback(async (key: string, m: number) => {
    setFailed(false);
    const res = await fetch(`/api/v1/me/timeline?member=${encodeURIComponent(key)}&months=${m}`, { cache: "no-store" }).catch(
      () => null,
    );
    if (!res?.ok) {
      setFailed(true);
      return;
    }
    setData((await res.json()) as Timeline);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void load(personKey, months), 0);
    return () => clearTimeout(id);
  }, [load, personKey, months]);

  const person = people.find((p) => p.key === personKey) ?? people[0]!;
  const items = (data?.items ?? []).filter((i) => !hidden.has(i.type));
  const counts = new Map<TimelineType, number>();
  for (const i of data?.items ?? []) counts.set(i.type, (counts.get(i.type) ?? 0) + 1);

  return (
    <div className="flex flex-col gap-4">
      {people.length > 1 ? (
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Person">
          {people.map((p, i) => {
            const on = p.key === personKey;
            return (
              <button
                key={p.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setPersonKey(p.key);
                  setMonths(24);
                  setData(null);
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors ${
                  on ? `border-transparent ${HUE_TILE[hueAt(i)]}` : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                <UserRound className="size-4" aria-hidden />
                {p.name}
                {p.key !== "self" ? <span className="text-xs font-normal opacity-75">{p.relation}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <SharePanel person={person} people={people} />

      {failed ? (
        <div className="uv-panel flex flex-col items-start gap-2 p-4 text-sm">
          <p className="text-muted-foreground">Couldn&apos;t load the timeline right now.</p>
          <button type="button" className="uv-btn-secondary h-9" onClick={() => void load(personKey, months)}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      ) : (
        <>
          {data.person.age != null ? (
            <p className="text-sm text-muted-foreground">
              {person.key === "self" ? "You" : data.person.name}, {data.person.age} years
            </p>
          ) : null}
          <VitalCards vitals={data.latestVitals} />

          <div className="flex flex-wrap gap-1.5" aria-label="Show types">
            {(Object.keys(TYPE_META) as TimelineType[]).map((t) => {
              const meta = TYPE_META[t];
              const Icon = meta.icon;
              const on = !hidden.has(t);
              const n = counts.get(t) ?? 0;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setHidden((prev) => {
                      const next = new Set(prev);
                      if (next.has(t)) next.delete(t);
                      else next.add(t);
                      return next;
                    })
                  }
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-opacity ${
                    HUE_TILE[meta.hue]
                  } ${on ? "" : "opacity-40"}`}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {meta.label}
                  <span className="tabular-nums opacity-75">{n}</span>
                </button>
              );
            })}
          </div>

          {items.length ? (
            <DataList
              listId="patient-timeline"
              label="Health timeline"
              cardsClassName="flex flex-col gap-1.5"
              columns={[
                { id: "date", header: "Date" },
                { id: "type", header: "Type" },
                { id: "title", header: "Title" },
                { id: "details", header: "Details" },
              ]}
              rows={items.map((it) => ({
                id: `${it.type}-${it.id}`,
                cells: {
                  date: { v: formatDate(it.at), sort: it.at },
                  type: { v: TYPE_META[it.type].label },
                  title: {
                    v: it.title,
                    node: it.href ? (
                      <a
                        href={it.href}
                        {...(it.href.startsWith("/api/") ? { target: "_blank", rel: "noreferrer" } : {})}
                        className="font-medium hover:text-brand"
                      >
                        {it.title}
                      </a>
                    ) : undefined,
                  },
                  details: { v: [it.upcoming ? "Upcoming" : null, it.subtitle].filter(Boolean).join(" · ") || null },
                },
                card: <TimelineRow it={it} />,
              }))}
            />
          ) : (
            <div className="uv-panel p-6 text-center text-sm text-muted-foreground">
              Nothing here yet for the last {data.months} months. Visits, prescriptions, reports, vitals and vaccines show up as you add them.
            </div>
          )}

          {data.hasOlder && data.months < 120 ? (
            <button type="button" className="uv-btn-ghost h-9 self-center text-sm" onClick={() => setMonths((m) => Math.min(120, m + 24))}>
              Show older
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}
