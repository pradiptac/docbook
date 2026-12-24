"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Pill, Star } from "lucide-react";

export type MedicinePick = {
  medicineName: string;
  genericName: string | null;
  dosage: string;
  form: string | null;
  frequency: string;
  duration: string;
  timing: string | null;
  instructions: string | null;
  category: string | null;
  source: "usual" | "list";
};

const MIN = 3;

/**
 * Medicine name box for the prescription writer. From three letters it
 * suggests the doctor's usual medicines, then brands and generics from the
 * starter list; picking one fills strength, form, dose, timing and days.
 * Any name can still be typed freely.
 */
export function MedicineInput({
  value,
  index,
  onChange,
  onPick,
}: {
  value: string;
  index: number;
  onChange: (name: string) => void;
  onPick: (m: MedicinePick) => void;
}) {
  const listId = useId();
  const [items, setItems] = useState<MedicinePick[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/v1/me/medicine-search?q=${encodeURIComponent(q)}`, {
        signal: ctrl.signal,
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { medicines: MedicinePick[] } | null) => {
          setItems(j?.medicines ?? []);
          setActive(0);
        })
        .catch(() => undefined);
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const show =
    open &&
    query.trim().length >= MIN &&
    value.trim().length >= MIN &&
    items.length > 0;
  const listRef = useRef<HTMLUListElement>(null);
  const [shift, setShift] = useState(0);

  // Keep the list on screen: on a phone the name box starts mid-row.
  useLayoutEffect(() => {
    if (!show || !boxRef.current || !listRef.current) return;
    const left = boxRef.current.getBoundingClientRect().left;
    const width = listRef.current.offsetWidth;
    const overflow = left + width - (window.innerWidth - 12);
    setShift(overflow > 0 ? -Math.min(overflow, left - 12) : 0);
  }, [show]);

  function pick(m: MedicinePick) {
    onPick(m);
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={boxRef} className="relative min-w-0">
      <input
        className="uv-input h-9 w-full text-sm font-medium"
        placeholder={`Medicine ${index + 1} (type 3 letters)`}
        aria-label={`Medicine ${index + 1} name`}
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => value.trim().length >= MIN && setOpen(true)}
        onKeyDown={(e) => {
          if (!show) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % items.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + items.length) % items.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            const m = items[active];
            if (m) pick(m);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {show ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          style={{ transform: shift ? `translateX(${shift}px)` : undefined }}
          aria-label="Medicine suggestions"
          className="absolute left-0 top-full z-30 mt-1 max-h-80 w-[min(28rem,calc(100vw-2.5rem))] overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-lg"
        >
          {items.map((m, i) => (
            <li
              key={`${m.medicineName}-${m.dosage}-${i}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-sm ${i === active ? "bg-muted" : ""}`}
            >
              <span
                className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${
                  m.source === "usual"
                    ? "bg-hue-amber-soft text-hue-amber"
                    : "bg-hue-teal-soft text-hue-teal"
                }`}
              >
                {m.source === "usual" ? (
                  <Star className="size-3.5" aria-hidden />
                ) : (
                  <Pill className="size-3.5" aria-hidden />
                )}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">
                  {[m.medicineName, m.dosage].filter(Boolean).join(" ")}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {[m.genericName, m.form, m.frequency, m.timing, m.duration]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span
                className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  m.source === "usual"
                    ? "bg-hue-amber-soft text-hue-amber"
                    : "bg-hue-sky-soft text-hue-sky"
                }`}
              >
                {m.source === "usual" ? "Your usual" : (m.category ?? "List")}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
