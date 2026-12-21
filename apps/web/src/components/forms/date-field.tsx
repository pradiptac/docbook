"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

/** "2026-12-18" → "18/12/2026". */
export function keyToDmy(key: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** "18/12/2026" → "2026-12-18", or null when it is not a real date. */
export function dmyToKey(text: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function autoSlash(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/**
 * Date entry in the house format, dd/mm/yyyy, whatever the device language.
 * `value` and `onChange` use calendar keys ("2026-12-18"); the native picker
 * opens from the calendar button.
 */
export function DateField({
  value: controlled,
  defaultValue = "",
  onChange,
  name,
  min,
  max,
  className,
  id,
  required,
  "aria-label": ariaLabel,
}: {
  /** Controlled calendar key ("2026-12-18"). Leave out and use defaultValue for a plain form field. */
  value?: string;
  defaultValue?: string;
  onChange?: (key: string) => void;
  /** Submits the calendar key ("2026-12-18") under this name, e.g. in a GET filter form. */
  name?: string;
  min?: string;
  max?: string;
  className?: string;
  id?: string;
  required?: boolean;
  "aria-label"?: string;
}) {
  const [own, setOwn] = useState(defaultValue);
  const value = controlled ?? own;
  const setValue = (key: string) => {
    if (controlled === undefined) setOwn(key);
    onChange?.(key);
  };
  const [text, setText] = useState(keyToDmy(value));
  const [bad, setBad] = useState(false);

  // When the date changes from outside (picker, parent), show it in the box.
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(keyToDmy(value));
    setBad(false);
  }

  function commit(next: string) {
    const key = dmyToKey(next);
    const outside = key && ((min && key < min) || (max && key > max));
    setBad(next.length > 0 && (!key || Boolean(outside)));
    if (key && !outside) setValue(key);
  }

  return (
    <span className={cn("relative flex", className)}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <input
        id={id}
        className={cn("uv-input h-10 w-full pr-10 tabular-nums", bad && "border-destructive")}
        inputMode="numeric"
        placeholder="dd/mm/yyyy"
        aria-label={ariaLabel}
        aria-invalid={bad || undefined}
        required={required}
        value={text}
        onChange={(e) => {
          const next = autoSlash(e.target.value);
          setText(next);
          if (next.length === 10) commit(next);
        }}
        onBlur={() => commit(text)}
      />
      <span className="absolute inset-y-0 right-0 flex w-10 items-center justify-center">
        <CalendarDays className="pointer-events-none size-4 text-muted-foreground" aria-hidden />
        <input
          type="date"
          tabIndex={-1}
          aria-hidden
          className="absolute inset-0 cursor-pointer opacity-0"
          value={value}
          min={min}
          max={max}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              /* older browsers open it on their own */
            }
          }}
          onChange={(e) => e.target.value && setValue(e.target.value)}
        />
      </span>
    </span>
  );
}
