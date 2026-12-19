"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Loader2, Search, X } from "lucide-react";

export type PickerOption = {
  id: string;
  title: string;
  subtitle?: string;
};

/**
 * Search-as-you-type picker backed by a JSON endpoint (`?q=`). Shows the
 * first matches on focus, filters while typing, and supports arrow keys,
 * Enter and Escape. The chosen option is shown as a chip with a clear button.
 */
export function SearchPicker<T>({
  label,
  placeholder,
  endpoint,
  toOption,
  value,
  onChange,
  emptyText,
}: {
  label: string;
  placeholder: string;
  endpoint: string;
  toOption: (row: T) => PickerOption;
  value: T | null;
  onChange: (row: T | null) => void;
  emptyText: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const res = await fetch(
          `${endpoint}?q=${encodeURIComponent(text.trim())}`,
          { signal: ctrl.signal },
        );
        if (!res.ok) throw new Error("search failed");
        setRows((await res.json()) as T[]);
        setActive(-1);
      } catch (err) {
        if (!ctrl.signal.aborted) {
          setRows([]);
          setFailed(err instanceof Error);
        }
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [endpoint, text, open]);

  function choose(row: T) {
    onChange(row);
    setText("");
    setOpen(false);
  }

  if (value) {
    const opt = toOption(value);
    return (
      <div className="flex flex-col gap-1 text-sm">
        <span>{label}</span>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2">
          <Check aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-medium">{opt.title}</span>
            {opt.subtitle ? (
              <span className="truncate text-xs text-muted-foreground">
                {opt.subtitle}
              </span>
            ) : null}
          </span>
          <button
            type="button"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => {
              onChange(null);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  const options = rows.map(toOption);
  const showList = open;

  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id={id}
          ref={inputRef}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showList && active >= 0 ? `${listId}-${active}` : undefined
          }
          autoComplete="off"
          className="uv-field w-full pl-9"
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((i) => (rows.length ? (i + 1) % rows.length : -1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (i <= 0 ? rows.length - 1 : i - 1));
            } else if (e.key === "Enter") {
              // Never submit the outer form from the search box.
              e.preventDefault();
              const row = rows[active >= 0 ? active : 0];
              if (open && row) choose(row);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {showList ? (
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className="absolute top-full right-0 left-0 z-30 mt-1.5 max-h-80 overflow-auto rounded-xl border border-border bg-popover p-1 shadow-lg"
          >
            {loading && rows.length === 0 ? (
              <li role="presentation" className="flex items-center gap-2 px-3 py-2 text-muted-foreground">
                <Loader2 aria-hidden className="size-4 animate-spin" /> Searching…
              </li>
            ) : failed ? (
              <li role="presentation" className="px-3 py-2 text-destructive">
                Could not search right now. Try again.
              </li>
            ) : options.length === 0 ? (
              <li role="presentation" className="px-3 py-2 text-muted-foreground">
                {emptyText}
              </li>
            ) : (
              options.map((opt, i) => (
                <li
                  key={opt.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(rows[i] as T)}
                  className={`flex cursor-pointer flex-col rounded-lg px-3 py-2 ${
                    i === active ? "bg-muted" : ""
                  }`}
                >
                  <span className="font-medium">{opt.title}</span>
                  {opt.subtitle ? (
                    <span className="text-xs text-muted-foreground">
                      {opt.subtitle}
                    </span>
                  ) : null}
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
