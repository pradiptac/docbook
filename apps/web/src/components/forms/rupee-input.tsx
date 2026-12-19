"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** "49900" (paise) → "499"; "" or null stays "". */
export function paiseToRupeesInput(paise: string | number | null | undefined): string {
  if (paise === "" || paise == null) return "";
  const n = Number(paise);
  if (!Number.isFinite(n)) return "";
  const rupees = n / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}

/** "499.5" (rupees) → 49950 (paise); blank or invalid → null. */
export function rupeesInputToPaise(rupees: string): number | null {
  const trimmed = rupees.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/** Amount field in whole rupees (paise allowed as decimals) with a ₹ prefix. */
export function RupeeInput({
  className,
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground"
      >
        ₹
      </span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        className={cn("uv-field h-10 pl-7 tabular-nums", className)}
        {...props}
      />
    </div>
  );
}
