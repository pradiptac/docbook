import type { ReactNode } from "react";
import { BrandMark } from "@/components/branding/brand-mark";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { loadPlatformBranding } from "@/lib/platform-branding";

/** Centred ~400px card on the canvas ground for sign-in and sign-up. */
export async function AuthShell({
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
  const branding = await loadPlatformBranding();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-canvas text-foreground">
      <header className="px-5 py-4">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
          <BrandMark
            href="/"
            name={branding.platformName}
            logoUrl={branding.logoUrl}
            logoDarkUrl={branding.logoDarkUrl}
            className="font-sans text-lg"
          />
          <LanguageSwitcher compact />
        </div>
      </header>
      <main className="flex flex-1 flex-col items-center px-4 pb-16 pt-6 sm:pt-12">
        <div className="uv-fade-up w-full max-w-[400px] rounded-xl border border-border bg-card p-6 text-card-foreground shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-8">
          <div className="mb-6 flex flex-col gap-1.5">
            <h1 className="font-sans text-xl font-semibold tracking-[-0.01em] text-foreground">
              {title}
            </h1>
            {support ? (
              <p className="text-sm leading-relaxed text-muted-foreground">{support}</p>
            ) : null}
          </div>
          {children}
        </div>
        {footer ? (
          <div className="uv-fade-up-delay mt-6 text-center text-sm text-muted-foreground">
            {footer}
          </div>
        ) : null}
      </main>
    </div>
  );
}

export const authFieldClass =
  "h-11 w-full rounded-lg border border-foreground/15 bg-card px-3.5 text-[15px] text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] hover:border-foreground/25 focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/10 disabled:opacity-60";
export const authLabelClass = "flex flex-col gap-1.5 text-sm font-medium text-foreground";
export const authPrimaryButtonClass =
  "inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";
export const authSecondaryButtonClass =
  "inline-flex h-11 w-full items-center justify-center rounded-lg border border-foreground/15 bg-card px-4 text-[15px] font-semibold text-foreground transition-colors hover:bg-foreground/[.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";
export const authErrorClass =
  "rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive";
