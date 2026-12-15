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
      className={`sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-md ${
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
            href="/search"
            className="rounded-xl px-3 py-2 text-muted-foreground transition-colors hover:text-foreground"
          >
            Find care
          </Link>
          {variant === "app" ? (
            <>
              <Link
                href="/patient/appointments"
                className="hidden rounded-xl px-3 py-2 text-muted-foreground transition-colors hover:text-foreground sm:inline"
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
              <Link
                href="/login"
                className="rounded-xl px-3 py-2 text-muted-foreground transition-colors hover:text-foreground"
              >
                Sign in
              </Link>
              <Link href="/register" className="uv-btn-primary h-9 px-4 text-xs">
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
