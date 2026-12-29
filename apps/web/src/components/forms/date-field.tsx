"use client";

import { useId, useState } from "react";
import { CalendarDays } from "lucide-react";
import { istDateKey } from "@/lib/format-ist";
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

/** What is wrong with a typed date, in words, or null when it is fine. */
export function dateProblem(
  key: string | null,
  { min, max, label = "The date", today = istDateKey() }: { min?: string; max?: string; label?: string; today?: string },
): string | null {
  if (!key) return "Enter a real date as dd/mm/yyyy.";
  if (max && key > max) return max === today ? `${label} can't be in the future.` : `${label} must be ${keyToDmy(max)} or earlier.`;
  if (min && key < min) return min === today ? `${label} can't be in the past.` : `${label} must be ${keyToDmy(min)} or later.`;
  return null;
}

/**
 * Date entry in the house format, dd/mm/yyyy, whatever the device language.
 * `value` and `onChange` use calendar keys ("2026-12-18"); the native picker
 * opens from the calendar button. A date that is not real, or falls outside
 * min and max, is explained under the box and stops the form from being sent.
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
  clearable,
  label = "The date",
  onValidity,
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
  /** Emptying the box gives "" instead of keeping the last date. */
  clearable?: boolean;
  /** Starts the message for a date outside min and max, e.g. "Date of birth". */
  label?: string;
  /** The message now shown, or null when the box is fine. For forms saved without a submit. */
  onValidity?: (message: string | null) => void;
  "aria-label"?: string;
}) {
  const [own, setOwn] = useState(defaultValue);
  const value = controlled ?? own;
  const setValue = (key: string) => {
    if (controlled === undefined) setOwn(key);
    onChange?.(key);
  };
  const [text, setText] = useState(keyToDmy(value));
  const [bad, setBadState] = useState<string | null>(null);
  const errorId = useId();
  const setBad = (message: string | null) => {
    setBadState(message);
    if (message !== bad) onValidity?.(message);
  };

  // When the date changes from outside (picker, parent), show it in the box.
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(keyToDmy(value));
    setBadState(null);
  }

  function commit(next: string) {
    const key = dmyToKey(next);
    if (!next && clearable) {
      setBad(null);
      setValue("");
      return;
    }
    const message = next ? dateProblem(key, { min, max, label }) : null;
    setBad(message);
    if (key && !message) setValue(key);
  }

  return (
    <span className={cn("flex flex-col gap-1", className)}>
      <span className="relative flex">
        {name ? <input type="hidden" name={name} value={value} /> : null}
        <input
          id={id}
          className={cn("uv-input h-10 w-full pr-10 tabular-nums", bad && "border-destructive")}
          inputMode="numeric"
          placeholder="dd/mm/yyyy"
          aria-label={ariaLabel}
          aria-invalid={bad ? true : undefined}
          aria-describedby={bad ? errorId : undefined}
          ref={(el) => el?.setCustomValidity(bad ?? "")}
          required={required}
          onInvalid={(e) => {
            // The message is already under the box; no browser bubble on top.
            if (!bad) return;
            e.preventDefault();
            e.currentTarget.focus();
          }}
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
            onChange={(e) => {
              if (!e.target.value) return;
              setBad(null);
              setText(keyToDmy(e.target.value));
              setValue(e.target.value);
            }}
          />
        </span>
      </span>
      {bad ? (
        <span id={errorId} role="alert" className="text-xs font-normal text-destructive">
          {bad}
        </span>
      ) : null}
    </span>
  );
}
