"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Public catalogue endpoints (same ones the doctor onboarding wizard reads). */
export type CatalogSource =
  | "/api/v1/registration-councils"
  | "/api/v1/languages"
  | "/api/v1/states";

export type CatalogOption = { id: string; name: string; slug?: string };

const cache = new Map<CatalogSource, Promise<CatalogOption[]>>();

/** One request per catalogue per page load; a failed request is retried next time. */
function loadCatalog(source: CatalogSource): Promise<CatalogOption[]> {
  const hit = cache.get(source);
  if (hit) return hit;
  const next = fetch(source)
    .then((res) => (res.ok ? res.json() : []))
    .then((body: unknown) => (Array.isArray(body) ? (body as CatalogOption[]) : []))
    .catch(() => [] as CatalogOption[]);
  next.then((rows) => {
    if (rows.length === 0) cache.delete(source);
  });
  cache.set(source, next);
  return next;
}

/** `null` while loading, then the catalogue rows (empty if the request failed). */
export function useCatalog(source: CatalogSource): CatalogOption[] | null {
  const [rows, setRows] = useState<CatalogOption[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadCatalog(source).then((next) => {
      if (alive) setRows(next);
    });
    return () => {
      alive = false;
    };
  }, [source]);
  return rows;
}

/** Keeps a saved value selectable even if it is no longer in the catalogue. */
function withCurrent(options: CatalogOption[], current: string): CatalogOption[] {
  if (!current || options.some((o) => o.name === current)) return options;
  return [{ id: `current:${current}`, name: current }, ...options];
}

export function CatalogSelect({
  source,
  value,
  onChange,
  placeholder = "Select…",
  className,
  disabled,
  ...props
}: Omit<React.ComponentProps<"select">, "value" | "onChange"> & {
  source: CatalogSource;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const rows = useCatalog(source);
  const options = withCurrent(rows ?? [], value);
  return (
    <select
      className={cn("uv-field h-10", className)}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      {...props}
      disabled={rows === null || disabled}
    >
      <option value="">{rows === null ? "Loading…" : placeholder}</option>
      {options.map((o) => (
        <option key={o.id} value={o.name}>
          {o.name}
        </option>
      ))}
    </select>
  );
}

/** Multi-select chips for spoken languages, built from `/api/v1/languages`. */
export function LanguagePicker({
  value,
  onChange,
  label = "Languages",
  className,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  label?: string;
  className?: string;
}) {
  const rows = useCatalog("/api/v1/languages");
  const options = [
    ...value
      .filter((v) => !(rows ?? []).some((o) => o.name === v))
      .map((v) => ({ id: `current:${v}`, name: v })),
    ...(rows ?? []),
  ];

  function toggle(name: string) {
    onChange(value.includes(name) ? value.filter((v) => v !== name) : [...value, name]);
  }

  return (
    <fieldset className={cn("flex flex-col gap-1.5", className)}>
      <legend className="uv-label mb-1.5">
        {label}
        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
          {value.length ? `${value.length} selected` : "Pick at least one"}
        </span>
      </legend>
      {rows === null ? (
        <p className="text-xs text-muted-foreground">Loading languages…</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {options.map((o) => {
            const on = value.includes(o.name);
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(o.name)}
                className={cn(
                  "h-8 rounded-full border px-3 text-xs font-medium transition-colors",
                  on
                    ? "border-brand bg-brand-soft text-brand-ink"
                    : "border-border text-muted-foreground hover:border-brand/40 hover:text-foreground",
                )}
              >
                {o.name}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
