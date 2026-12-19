"use client";

import { useRef } from "react";
import { Search } from "lucide-react";

export type FilterSelect = {
  name: string;
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
};

/**
 * GET filter form for public lists: search box plus dropdowns built from
 * existing data. Changing a dropdown applies it at once; works without JS.
 */
export function FilterBar({
  action,
  q,
  placeholder,
  searchLabel,
  selects,
}: {
  action: string;
  q: string;
  placeholder: string;
  searchLabel: string;
  selects: FilterSelect[];
}) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      action={action}
      method="get"
      role="search"
      className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-2 shadow-[0_10px_30px_-24px_rgb(15_42_40/0.45)] md:flex-row md:items-center"
    >
      <label className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-background px-3">
        <Search className="size-4.5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">{searchLabel}</span>
        <input
          name="q"
          defaultValue={q}
          placeholder={placeholder}
          enterKeyHint="search"
          autoComplete="off"
          maxLength={120}
          className="h-10 w-full bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
      </label>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        {selects.map((s) => (
          <label key={s.name} className="min-w-0">
            <span className="sr-only">{s.label}</span>
            <select
              name={s.name}
              defaultValue={s.value}
              onChange={() => ref.current?.requestSubmit()}
              className="uv-input h-10 w-full truncate rounded-xl pr-8 text-sm sm:w-auto sm:max-w-[13rem]"
            >
              {s.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button type="submit" className="uv-btn-primary col-span-2 h-10 rounded-xl px-5 text-sm font-semibold sm:col-span-1">
          {searchLabel}
        </button>
      </div>
    </form>
  );
}
