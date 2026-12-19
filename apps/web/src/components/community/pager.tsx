import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Previous / next links that keep the current filters. */
export function Pager({
  path,
  params,
  page,
  pageSize,
  total,
  prevLabel,
  nextLabel,
}: {
  path: string;
  params: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
  prevLabel: string;
  nextLabel: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    const s = sp.toString();
    return s ? `${path}?${s}` : path;
  };
  const cls =
    "inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:border-brand/40 hover:text-brand";
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cls} rel="prev">
          <ChevronLeft className="size-4" aria-hidden />
          {prevLabel}
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted-foreground">
        {page} / {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={cls} rel="next">
          {nextLabel}
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
