import type { ReactNode } from "react";
import { BrandMark } from "@/components/branding/brand-mark";
import { MedicalArt } from "@/components/illustrations/medical-art";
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
        <div className="uv-fade-up relative w-full max-w-[400px] overflow-hidden rounded-xl border border-border bg-card p-6 text-card-foreground shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-8">
          {/* The shield sits softly behind the heading, not above the card. */}
          <MedicalArt
            name="shield"
            className="pointer-events-none absolute -right-6 -top-4 w-36 opacity-[0.16] sm:w-40 dark:opacity-[0.12]"
          />
          <div className="relative mb-6 flex flex-col gap-1.5 pr-10">
            <h1 className="font-sans text-xl font-semibold tracking-[-0.01em] text-foreground">
              {title}
            </h1>
            {support ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {support}
              </p>
            ) : null}
          </div>
          <div className="relative">{children}</div>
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
