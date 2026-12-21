"use client";

import { HUE_TILE, hueFor } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, SearchX } from "lucide-react";

export type DirectoryItem = {
  key: string;
  title: string;
  subtitle?: string;
  href: string;
  /** Short counts line, e.g. "12 doctors · 3 clinics". */
  meta?: string;
  /** Heading the item is listed under (e.g. its state). */
  group?: string;
  /** Extra words the filter matches (aliases, state name …). */
  terms?: string;
  /** Picture shown instead of the shared icon. */
  visual?: ReactNode;
};

function norm(v: string) {
  return v
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

/** Search-as-you-type list of directory links, optionally grouped. */
export function DirectoryFilter({
  items,
  placeholder,
  emptyText,
  label,
  icon,
}: {
  items: DirectoryItem[];
  placeholder: string;
  emptyText: string;
  label: string;
  icon?: ReactNode;
}) {
  const [q, setQ] = useState("");
  const deferred = useDeferredValue(q);
  const filtered = useMemo(() => {
    const needle = norm(deferred.trim());
    if (!needle) return items;
    return items.filter((it) => norm(`${it.title} ${it.subtitle ?? ""} ${it.group ?? ""} ${it.terms ?? ""}`).includes(needle));
  }, [items, deferred]);

  const groups = useMemo(() => {
    const map = new Map<string, DirectoryItem[]>();
    for (const it of filtered) {
      const g = it.group ?? "";
      map.set(g, [...(map.get(g) ?? []), it]);
    }
    return [...map.entries()];
  }, [filtered]);

  return (
    <div className="flex flex-col gap-5">
      <label className="flex h-12 items-center gap-3 rounded-2xl border border-border bg-card px-4 focus-within:ring-2 focus-within:ring-ring/40">
        <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">{label}</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="search"
          className="w-full bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground" aria-live="polite">
          {filtered.length}/{items.length}
        </span>
      </label>

      {filtered.length === 0 ? (
        <p className="flex items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          <SearchX className="size-4" aria-hidden />
          {emptyText}
        </p>
      ) : (
        groups.map(([group, list]) => (
          <section key={group || "all"} className="flex flex-col gap-2.5">
            {group ? (
              <h2 className="text-sm font-medium text-muted-foreground">{group}</h2>
            ) : null}
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((it) => (
                <li key={it.key}>
                  <Link
                    href={it.href}
                    className="group flex h-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-brand/40 hover:shadow-[0_12px_28px_-18px_rgb(15_42_40/0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0"
                  >
                    {it.visual ? (
                      <span className="shrink-0 transition-transform duration-300 group-hover:-rotate-6 motion-reduce:transition-none">{it.visual}</span>
                    ) : icon ? (
                      <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[hueFor(String(it.href))])}>
                        {icon}
                      </span>
                    ) : null}
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[15px] font-semibold text-foreground">{it.title}</span>
                      {it.meta || it.subtitle ? (
                        <span className="truncate text-[13px] text-muted-foreground">
                          {[it.subtitle, it.meta].filter(Boolean).join(" · ")}
                        </span>
                      ) : null}
                    </span>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
