"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type DataTableColumn<T> = {
  id: string;
  header: string;
  /** Desktop cell */
  cell: (row: T) => ReactNode;
  /** Optional sort key for client sort of current page */
  sortValue?: (row: T) => string | number | null | undefined;
  className?: string;
  /** Hide on mobile card body (still shown as title if primary) */
  primary?: boolean;
};

type Props<T> = {
  columns: DataTableColumn<T>[];
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyBody?: string;
  className?: string;
  /** Optional filter controls rendered in the toolbar */
  toolbarEnd?: ReactNode;
  /** Mobile card override; defaults to primary + labeled fields */
  mobileCard?: (row: T) => ReactNode;
};

const PAGE_SIZES = [10, 25, 50, 100] as const;

export function DataTable<T>({
  columns,
  rows,
  total,
  page,
  pageSize,
  rowKey,
  searchPlaceholder = "Search…",
  emptyTitle = "No results",
  emptyBody = "Try a different search or clear filters.",
  className,
  toolbarEnd,
  mobileCard,
}: Props<T>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const qFromUrl = searchParams.get("q") ?? "";
  const [q, setQ] = useState(qFromUrl);
  const [sortId, setSortId] = useState<string | null>(
    searchParams.get("sort") || null,
  );
  const [sortDir, setSortDir] = useState<"asc" | "desc">(
    searchParams.get("dir") === "desc" ? "desc" : "asc",
  );

  useEffect(() => {
    setQ(qFromUrl);
  }, [qFromUrl]);

  const pushParams = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      startTransition(() => {
        router.push(qs ? `${pathname}?${qs}` : pathname);
      });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (q === qFromUrl) return;
      pushParams({ q: q.trim() || null, page: "1" });
    }, 250);
    return () => window.clearTimeout(handle);
  }, [q, qFromUrl, pushParams]);

  const sortedRows = useMemo(() => {
    if (!sortId) return rows;
    const col = columns.find((c) => c.id === sortId);
    if (!col?.sortValue) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      const aNull = av == null || av === "";
      const bNull = bv == null || bv === "";
      if (aNull && bNull) return 0;
      if (aNull) return 1;
      if (bNull) return -1;
      if (typeof av === "number" && typeof bv === "number") {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      const cmp = String(av).localeCompare(String(bv), undefined, {
        numeric: true,
        sensitivity: "base",
      });
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [columns, rows, sortDir, sortId]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const primaryCol = columns.find((c) => c.primary) ?? columns[0];

  function toggleSort(id: string) {
    if (sortId !== id) {
      setSortId(id);
      setSortDir("asc");
      pushParams({ sort: id, dir: "asc" });
      return;
    }
    if (sortDir === "asc") {
      setSortDir("desc");
      pushParams({ sort: id, dir: "desc" });
      return;
    }
    setSortId(null);
    setSortDir("asc");
    pushParams({ sort: null, dir: null });
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-[12px] border border-border bg-card",
        pending && "db-loading-hold",
        className,
      )}
    >
      <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative flex min-h-10 flex-1 items-center">
          <Search
            className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={searchPlaceholder}
            className="uv-field h-10 min-h-10 w-full pl-9 text-sm max-md:min-h-11"
            aria-label={searchPlaceholder}
          />
        </label>
        {toolbarEnd ? (
          <div className="flex flex-wrap items-center gap-2">{toolbarEnd}</div>
        ) : null}
      </div>

      {total === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <p className="text-base font-medium text-foreground">{emptyTitle}</p>
          <p className="text-sm text-muted-foreground">{emptyBody}</p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  {columns.map((col) => {
                    const sortable = Boolean(col.sortValue);
                    const ariaSort =
                      sortId === col.id
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : "none";
                    return (
                      <th
                        key={col.id}
                        scope="col"
                        aria-sort={sortable ? ariaSort : undefined}
                        className={cn(
                          "h-10 px-4 text-[13px] font-medium text-muted-foreground",
                          col.className,
                        )}
                      >
                        {sortable ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 hover:text-foreground"
                            onClick={() => toggleSort(col.id)}
                          >
                            {col.header}
                            {sortId === col.id ? (
                              <span aria-hidden>
                                {sortDir === "asc" ? "↑" : "↓"}
                              </span>
                            ) : null}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className="border-b border-border last:border-b-0 transition-colors duration-[100ms] hover:bg-black/[.02]"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.id}
                        className={cn(
                          "h-[52px] px-4 align-middle text-foreground",
                          col.className,
                        )}
                      >
                        {col.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="flex flex-col gap-2 p-3 md:hidden">
            {sortedRows.map((row) => (
              <li
                key={rowKey(row)}
                className="rounded-[10px] border border-border bg-card p-3"
              >
                {mobileCard ? (
                  mobileCard(row)
                ) : (
                  <div className="flex flex-col gap-2">
                    {primaryCol ? (
                      <div className="text-base font-medium">
                        {primaryCol.cell(row)}
                      </div>
                    ) : null}
                    {columns
                      .filter((c) => c !== primaryCol)
                      .map((c) => (
                        <div
                          key={c.id}
                          className="flex items-start justify-between gap-3 text-sm"
                        >
                          <span className="text-muted-foreground">
                            {c.header}
                          </span>
                          <span className="text-right text-foreground">
                            {c.cell(row)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="flex flex-col gap-3 border-t border-border px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {total === 0
            ? "Showing 0 of 0"
            : `Showing ${from}–${to} of ${total}`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Rows
            <select
              className="uv-field h-10 min-h-10 w-auto text-sm max-md:min-h-11"
              value={pageSize}
              onChange={(e) =>
                pushParams({ pageSize: e.target.value, page: "1" })
              }
            >
              {PAGE_SIZES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="db-press inline-flex size-10 items-center justify-center rounded-[10px] border border-border disabled:opacity-40 max-md:size-11"
              disabled={page <= 1}
              aria-label="Previous page"
              onClick={() => pushParams({ page: String(page - 1) })}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <span className="min-w-16 text-center text-sm tabular-nums">
              {page} / {pageCount}
            </span>
            <button
              type="button"
              className="db-press inline-flex size-10 items-center justify-center rounded-[10px] border border-border disabled:opacity-40 max-md:size-11"
              disabled={page >= pageCount}
              aria-label="Next page"
              onClick={() => pushParams({ page: String(page + 1) })}
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Convenience link styled for table cells. */
export function DataTableLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className="font-medium text-foreground underline-offset-2 hover:underline">
      {children}
    </Link>
  );
}
