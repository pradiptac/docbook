"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";

export type PickOption = { id: string; label: string; hint?: string | null };

/**
 * Pick several rows from existing data (specialities, doctors): chips for
 * what is picked plus a filterable checklist.
 */
export function MultiPick({
  options,
  value,
  onChange,
  placeholder = "Search…",
  emptyLabel = "Nothing picked",
  id,
}: {
  options: PickOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  emptyLabel?: string;
  id?: string;
}) {
  const [q, setQ] = useState("");
  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(s)) : options).slice(0, 60);
  }, [options, q]);
  const toggle = (oid: string) => onChange(value.includes(oid) ? value.filter((v) => v !== oid) : [...value, oid]);

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-2">
      <div className="flex min-h-7 flex-wrap gap-1.5">
        {value.length ? (
          value.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-0.5 pl-2.5 pr-1 text-xs font-medium text-brand-ink">
              {byId.get(v)?.label ?? v}
              <button type="button" className="rounded-full p-0.5 hover:bg-brand/15" onClick={() => toggle(v)} aria-label={`Remove ${byId.get(v)?.label ?? v}`}>
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))
        ) : (
          <span className="px-1 text-xs text-muted-foreground">{emptyLabel}</span>
        )}
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input id={id} className="uv-field h-8 w-full pl-8 text-sm" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="max-h-44 overflow-y-auto text-sm">
        {shown.map((o) => (
          <li key={o.id}>
            <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-muted">
              <input type="checkbox" className="size-3.5 accent-brand" checked={value.includes(o.id)} onChange={() => toggle(o.id)} />
              <span className="flex-1 truncate">{o.label}</span>
              {o.hint ? <span className="truncate text-xs text-muted-foreground">{o.hint}</span> : null}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
