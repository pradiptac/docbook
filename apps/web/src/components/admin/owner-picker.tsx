"use client";

import { useId, useRef, useState } from "react";
import { Building2, Check, Loader2, Search, Stethoscope, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type OwnerKind = "doctor" | "clinic";

export type OwnerOption = {
  id: string;
  label: string;
  detail: string | null;
};

type DoctorRow = {
  id: string;
  slug: string;
  displayName: string | null;
  user?: { email?: string | null } | null;
};
type ClinicRow = {
  id: string;
  name: string;
  slug: string;
  primaryBranch?: { city?: string | null; state?: string | null } | null;
};

/** Search the existing admin list APIs (first 10 matches). */
async function searchOwners(kind: OwnerKind, q: string): Promise<OwnerOption[]> {
  const params = new URLSearchParams({ pageSize: "10", sort: "name" });
  if (q.trim()) params.set("q", q.trim());
  const res = await fetch(`/api/v1/admin/${kind === "doctor" ? "doctors" : "clinics"}?${params}`, {
    credentials: "include",
  }).catch(() => null);
  if (!res?.ok) return [];
  const body = (await res.json().catch(() => null)) as {
    doctors?: DoctorRow[];
    clinics?: ClinicRow[];
  } | null;
  if (kind === "doctor") {
    return (body?.doctors ?? []).map((d) => ({
      id: d.id,
      label: d.displayName ?? d.slug,
      detail: d.user?.email ?? `/${d.slug}`,
    }));
  }
  return (body?.clinics ?? []).map((c) => ({
    id: c.id,
    label: c.name,
    detail:
      [c.primaryBranch?.city, c.primaryBranch?.state].filter(Boolean).join(", ") || `/${c.slug}`,
  }));
}

/**
 * Accessible combobox for picking a doctor or clinic by name instead of
 * pasting an id. Keyboard: ↑/↓ to move, Enter to pick, Escape to close.
 */
export function OwnerPicker({
  kind,
  value,
  onChange,
  label,
  className,
}: {
  kind: OwnerKind;
  value: OwnerOption | null;
  onChange: (next: OwnerOption | null) => void;
  label: string;
  className?: string;
}) {
  const listId = useId();
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<OwnerOption[]>([]);
  const [active, setActive] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  function run(q: string) {
    if (timer.current) clearTimeout(timer.current);
    setLoading(true);
    timer.current = setTimeout(() => {
      const ticket = ++seq.current;
      void searchOwners(kind, q).then((rows) => {
        if (ticket !== seq.current) return;
        setResults(rows);
        setActive(0);
        setLoading(false);
      });
    }, 220);
  }

  function pick(option: OwnerOption) {
    onChange(option);
    setQuery("");
    setOpen(false);
  }

  if (value) {
    return (
      <div className={cn("flex flex-col gap-1 text-sm", className)}>
        <span className="uv-label">{label}</span>
        <div className="flex h-10 items-center gap-2 rounded-[10px] border border-brand/30 bg-brand-soft/50 px-3">
          {kind === "doctor" ? (
            <Stethoscope className="size-4 shrink-0 text-brand" aria-hidden />
          ) : (
            <Building2 className="size-4 shrink-0 text-brand" aria-hidden />
          )}
          <span className="min-w-0 flex-1 truncate">
            <span className="font-medium text-foreground">{value.label}</span>
            {value.detail ? (
              <span className="ml-1.5 text-xs text-muted-foreground">{value.detail}</span>
            ) : null}
          </span>
          <button
            type="button"
            className="rounded-md p-1 text-muted-foreground hover:bg-foreground/6 hover:text-foreground"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => onChange(null)}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    );
  }

  const activeId = open && results[active] ? `${listId}-${results[active].id}` : undefined;

  return (
    <div className={cn("relative flex flex-col gap-1 text-sm", className)}>
      <label htmlFor={inputId} className="uv-label">
        {label}
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          id={inputId}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          className="uv-field h-10 pl-9"
          placeholder={kind === "doctor" ? "Search doctors by name" : "Search clinics by name"}
          value={query}
          onFocus={() => {
            setOpen(true);
            if (results.length === 0) run(query);
          }}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            run(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              const hit = results[active];
              if (open && hit) {
                e.preventDefault();
                pick(hit);
              }
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {loading ? (
          <Loader2
            className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-hidden
          />
        ) : null}
      </div>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-[10px] border border-border bg-popover p-1 text-popover-foreground shadow-med"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 text-muted-foreground" role="presentation">
              {loading ? "Searching…" : "No matches"}
            </li>
          ) : (
            results.map((r, i) => (
              <li
                key={r.id}
                id={`${listId}-${r.id}`}
                role="option"
                aria-selected={i === active}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-md px-3 py-2",
                  i === active ? "bg-brand-soft text-brand-ink" : "hover:bg-muted",
                )}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(r);
                }}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.label}</span>
                  {r.detail ? (
                    <span className="block truncate text-xs text-muted-foreground">{r.detail}</span>
                  ) : null}
                </span>
                {i === active ? <Check className="size-4 shrink-0" aria-hidden /> : null}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
