/** Client-safe auth form class names. No server imports — safe for `"use client"` modules. */

export const authFieldClass =
  "h-11 w-full rounded-lg border border-foreground/15 bg-card px-3.5 text-[15px] text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] hover:border-foreground/25 focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/10 disabled:opacity-60";
export const authLabelClass =
  "flex flex-col gap-1.5 text-sm font-medium text-foreground";
export const authPrimaryButtonClass =
  "inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";
export const authSecondaryButtonClass =
  "inline-flex h-11 w-full items-center justify-center rounded-lg border border-foreground/15 bg-card px-4 text-[15px] font-semibold text-foreground transition-colors hover:bg-foreground/[.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";
export const authErrorClass =
  "rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive";
