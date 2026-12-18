import type { ReactNode } from "react";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { Translated } from "@/components/i18n/translated";

/** Centred ~400px card on the canvas ground for sign-in and sign-up. */
export function AuthShell({
  title,
  support,
  children,
  footer,
}: {
  title: ReactNode;
  support?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[var(--db-canvas,#F6F7F8)] text-neutral-950">
      <header className="px-5 py-4">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
          <Link href="/" className="uv-brand-mark font-sans text-lg">
            <span className="uv-brand-dot" aria-hidden />
            <Translated id="common.brand" />
          </Link>
          <LanguageSwitcher compact />
        </div>
      </header>
      <main className="flex flex-1 flex-col items-center px-4 pb-16 pt-6 sm:pt-12">
        <div className="uv-fade-up w-full max-w-[400px] rounded-xl border border-black/10 bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-8">
          <div className="mb-6 flex flex-col gap-1.5">
            <h1 className="font-sans text-xl font-semibold tracking-[-0.01em] text-neutral-950">
              {title}
            </h1>
            {support ? (
              <p className="text-sm leading-relaxed text-neutral-600">{support}</p>
            ) : null}
          </div>
          {children}
        </div>
        {footer ? (
          <div className="uv-fade-up-delay mt-6 text-center text-sm text-neutral-600">
            {footer}
          </div>
        ) : null}
      </main>
    </div>
  );
}

export const authFieldClass =
  "h-11 w-full rounded-lg border border-black/15 bg-white px-3.5 text-[15px] text-neutral-950 placeholder:text-neutral-400 transition-[border-color,box-shadow] hover:border-black/25 focus-visible:border-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/10 disabled:opacity-60";
export const authLabelClass = "flex flex-col gap-1.5 text-sm font-medium text-neutral-900";
export const authPrimaryButtonClass =
  "inline-flex h-11 w-full items-center justify-center rounded-lg bg-neutral-950 px-4 text-[15px] font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:cursor-not-allowed disabled:opacity-50";
export const authSecondaryButtonClass =
  "inline-flex h-11 w-full items-center justify-center rounded-lg border border-black/15 bg-white px-4 text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:cursor-not-allowed disabled:opacity-50";
export const authErrorClass =
  "rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive";
