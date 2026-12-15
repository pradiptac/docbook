import Link from "next/link";

export function SiteHeader({
  compact = false,
  variant = "marketing",
}: {
  compact?: boolean;
  variant?: "marketing" | "app";
}) {
  return (
    <header
      className={`uv-chrome-in sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-md ${
        compact ? "py-3" : "py-4"
      }`}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href={variant === "app" ? "/patient" : "/"} className="uv-brand-mark">
          <span className="uv-brand-dot" aria-hidden />
          Docbook
        </Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <Link
            href={variant === "marketing" ? "/#search" : "/search"}
            className="uv-nav-link"
          >
            Find care
          </Link>
          {variant === "app" ? (
            <>
              <Link
                href="/patient/appointments"
                className="uv-nav-link hidden sm:inline"
              >
                Visits
              </Link>
              <Link
                href="/patient/account"
                className="uv-btn-primary h-9 px-4 text-xs"
              >
                Account
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="uv-nav-link">
                Sign in
              </Link>
              <Link href="/register" className="uv-btn-primary h-9 px-4 text-xs">
                Start free
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
