import Link from "next/link";
import { cn } from "@/lib/utils";

export type BrandMarkProps = {
  href?: string;
  name: string;
  logoUrl?: string | null;
  logoDarkUrl?: string | null;
  className?: string;
  /** Text size of the logo image. */
  size?: "sm" | "md" | "lg";
};

const SIZE = {
  sm: "h-6 max-w-[7.5rem]",
  md: "h-7 max-w-[9rem]",
  lg: "h-8 max-w-[11rem]",
} as const;

/**
 * Platform wordmark / logo. Light logo is default; dark logo shows under
 * `[data-theme]` dark variants via CSS (`.db-brand-logo-dark`).
 */
export function BrandMark({
  href = "/",
  name,
  logoUrl,
  logoDarkUrl,
  className,
  size = "md",
}: BrandMarkProps) {
  const hasLogo = Boolean(logoUrl);
  const content = hasLogo ? (
    <span
      className={cn(
        "relative inline-flex items-center",
        logoDarkUrl ? "db-brand-has-dark" : null,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logoUrl!}
        alt={name}
        className={cn(
          "db-brand-logo-light w-auto object-contain object-left",
          SIZE[size],
        )}
      />
      {logoDarkUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoDarkUrl}
          alt=""
          aria-hidden
          className={cn(
            "db-brand-logo-dark pointer-events-none absolute inset-y-0 left-0 w-auto object-contain object-left opacity-0",
            SIZE[size],
          )}
        />
      ) : null}
    </span>
  ) : (
    <>
      <span className="uv-brand-dot" aria-hidden />
      {name}
    </>
  );

  return (
    <Link
      href={href}
      className={cn("uv-brand-mark", className)}
      aria-label={name}
    >
      {content}
    </Link>
  );
}
