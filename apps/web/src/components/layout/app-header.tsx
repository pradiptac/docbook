import Link from "next/link";

export function AppHeader({
  title,
  backHref,
}: {
  title?: string;
  backHref?: string;
}) {
  return (
    <header className="uv-app-header uv-chrome-in md:hidden">
      <div className="flex items-center gap-3">
        {backHref ? (
          <Link
            href={backHref}
            className="inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary"
            aria-label="Back"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M15 18 9 12l6-6" />
            </svg>
          </Link>
        ) : (
          <Link href="/patient" className="uv-brand-mark text-lg">
            <span className="uv-brand-dot" aria-hidden />
            Docbook
          </Link>
        )}
        {title && backHref ? (
          <p className="font-heading text-lg font-semibold tracking-tight">
            {title}
          </p>
        ) : null}
      </div>
    </header>
  );
}
