"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Filter,
  Settings2,
  X,
} from "lucide-react";
import { downloadCsv, toCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type DataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | null | undefined;
  /** What the export holds, when it is not the cell text or `sortValue` (dates, money, badges). */
  exportValue?: (row: T) => string | number | null | undefined;
  className?: string;
  primary?: boolean;
  /** Hide from Columns menu default (still available to toggle on). */
  hiddenByDefault?: boolean;
  align?: "left" | "right";
};

export type DataTableFilterOption = { value: string; label: string };

export type DataTableFilterDef = {
  id: string;
  label: string;
  options: DataTableFilterOption[];
};

export type DataTableBulkAction = {
  id: string;
  label: string;
  onClick: (ids: string[]) => void | Promise<void>;
  destructive?: boolean;
};

type Density = "comfortable" | "compact";

type Props<T> = {
  tableId: string;
  columns: DataTableColumn<T>[];
  rows: T[];
  total: number;
  /** Every matching row, for the export; `rows` is only this page. A function is called on export. */
  exportRows: T[] | (() => Promise<T[]>);
  page: number;
  pageSize: number;
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  emptyTitle?: string;
  emptyBody?: string;
  filteredEmptyTitle?: string;
  className?: string;
  filters?: DataTableFilterDef[];
  selectable?: boolean;
  bulkActions?: DataTableBulkAction[];
  primaryAction?: ReactNode;
  enableColumnsMenu?: boolean;
  enableExport?: boolean;
  enableCustomize?: boolean;
  toolbarEnd?: ReactNode;
  rowActions?: (row: T) => ReactNode;
  mobileCard?: (row: T) => ReactNode;
};

const PAGE_SIZES = [10, 25, 50, 100] as const;

function loadPrefs(tableId: string) {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`datatable:${tableId}`);
    return raw
      ? (JSON.parse(raw) as {
          hidden?: string[];
          density?: Density;
          pageSize?: number;
        })
      : null;
  } catch {
    return null;
  }
}

function savePrefs(
  tableId: string,
  prefs: { hidden?: string[]; density?: Density; pageSize?: number },
) {
  try {
    localStorage.setItem(`datatable:${tableId}`, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

export function DataTable<T>({
  tableId,
  columns,
  rows,
  exportRows,
  total,
  page,
  pageSize,
  rowKey,
  searchPlaceholder = "Search…",
  emptyTitle = "No results yet",
  emptyBody = "Nothing here yet.",
  filteredEmptyTitle = "No results match",
  className,
  filters = [],
  selectable = false,
  bulkActions = [],
  primaryAction,
  enableColumnsMenu = true,
  enableExport = true,
  enableCustomize = true,
  toolbarEnd,
  rowActions,
  mobileCard,
}: Props<T>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const qFromUrl = searchParams.get("q") ?? "";
  const [q, setQ] = useState(qFromUrl);
  const lastWrittenQ = useRef(qFromUrl.trim());
  const composingRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<number | null>(null);
  const [sortId, setSortId] = useState<string | null>(
    searchParams.get("sort") || null,
  );
  const [sortDir, setSortDir] = useState<"asc" | "desc">(
    searchParams.get("dir") === "desc" ? "desc" : "asc",
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const [density, setDensity] = useState<Density>("comfortable");
  const [hidden, setHidden] = useState<Set<string>>(
    () =>
      new Set(columns.filter((c) => c.hiddenByDefault).map((c) => c.id)),
  );

  useEffect(() => {
    const prefs = loadPrefs(tableId);
    if (!prefs) return;
    // Saved column/density prefs live in localStorage, so they can only be read after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (prefs.hidden) setHidden(new Set(prefs.hidden));
    if (prefs.density) setDensity(prefs.density);
  }, [tableId]);

  // Sync local q from URL only for external navigation (Back/Forward/Clear),
  // not when the URL is an echo of a value this component just wrote.
  useEffect(() => {
    if (qFromUrl.trim() === lastWrittenQ.current) return;
    setQ(qFromUrl);
    lastWrittenQ.current = qFromUrl.trim();
  }, [qFromUrl]);

  const filterSig = useMemo(
    () =>
      filters.map((f) => `${f.id}:${searchParams.get(f.id) ?? ""}`).join("|"),
    [filters, searchParams],
  );

  // Clear selection when page / pageSize / filters change visible rows —
  // not on search-only URL echoes or unrelated searchParams identity churn.
  const selectionKey = `${page}|${pageSize}|${filterSig}`;
  const [selectionFor, setSelectionFor] = useState(selectionKey);
  if (selectionFor !== selectionKey) {
    setSelectionFor(selectionKey);
    setSelected(new Set());
  }

  const replaceParams = useCallback(
    (patch: Record<string, string | null>) => {
      const live =
        typeof window !== "undefined"
          ? window.location.search
          : searchParams.toString();
      const next = new URLSearchParams(live);
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === "") next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [pathname, router, searchParams],
  );

  const commitSearch = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (trimmed === lastWrittenQ.current && trimmed === qFromUrl) return;
      lastWrittenQ.current = trimmed;
      replaceParams({ q: trimmed || null, page: "1" });
    },
    [qFromUrl, replaceParams],
  );

  const clearSearch = useCallback(() => {
    if (debounceRef.current != null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setQ("");
    lastWrittenQ.current = "";
    replaceParams({ q: null, page: "1" });
    searchInputRef.current?.focus();
  }, [replaceParams]);

  useEffect(() => {
    if (composingRef.current) return;
    if (q.trim() === qFromUrl) return;
    if (debounceRef.current != null) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      if (composingRef.current) return;
      commitSearch(q);
    }, 250);
    return () => {
      if (debounceRef.current != null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [q, qFromUrl, commitSearch]);

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hidden.has(c.id)),
    [columns, hidden],
  );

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
  const primaryCol = visibleColumns.find((c) => c.primary) ?? visibleColumns[0];
  const allIds = sortedRows.map((r) => rowKey(r));
  const allSelected =
    allIds.length > 0 && allIds.every((id) => selected.has(id));
  const someSelected = allIds.some((id) => selected.has(id));
  const hasActiveFilters =
    Boolean(qFromUrl) ||
    filters.some((f) => Boolean(searchParams.get(f.id)));
  const rowH = density === "compact" ? "h-10" : "h-[52px]";

  const activeFilterChips = filters
    .map((f) => {
      const value = searchParams.get(f.id);
      if (!value) return null;
      const opt = f.options.find((o) => o.value === value);
      return { id: f.id, label: f.label, valueLabel: opt?.label ?? value };
    })
    .filter(Boolean) as { id: string; label: string; valueLabel: string }[];

  function toggleSort(id: string) {
    if (sortId !== id) {
      setSortId(id);
      setSortDir("asc");
      replaceParams({ sort: id, dir: "asc" });
      return;
    }
    if (sortDir === "asc") {
      setSortDir("desc");
      replaceParams({ sort: id, dir: "desc" });
      return;
    }
    setSortId(null);
    setSortDir("asc");
    replaceParams({ sort: null, dir: null });
  }

  function toggleHidden(id: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      savePrefs(tableId, {
        hidden: [...next],
        density,
        pageSize,
      });
      return next;
    });
  }

  async function exportCsv() {
    let all: T[];
    setExporting(true);
    setExportFailed(false);
    try {
      all = typeof exportRows === "function" ? await exportRows() : exportRows;
    } catch {
      setExportFailed(true);
      return;
    } finally {
      setExporting(false);
    }
    downloadCsv(
      tableId.replaceAll(".", "-"),
      toCsv(
        visibleColumns.map((c) => c.header),
        all.map((row) =>
          visibleColumns.map((c) => {
            if (c.exportValue) return c.exportValue(row);
            const node = c.cell(row);
            return typeof node === "string" || typeof node === "number" ? node : c.sortValue?.(row);
          }),
        ),
      ),
    );
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {/* Toolbar — stays interactive while results refresh */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <label className="relative flex min-h-10 min-w-[12rem] flex-1 items-center sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
              aria-hidden
            />
            <input
              ref={searchInputRef}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onCompositionStart={() => {
                composingRef.current = true;
              }}
              onCompositionEnd={(e) => {
                composingRef.current = false;
                setQ(e.currentTarget.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (debounceRef.current != null) {
                    window.clearTimeout(debounceRef.current);
                    debounceRef.current = null;
                  }
                  commitSearch(q);
                  return;
                }
                if (e.key === "Escape" && q !== "") {
                  e.preventDefault();
                  clearSearch();
                }
              }}
              placeholder={searchPlaceholder}
              className="db-datatable-search uv-field h-10 min-h-10 w-full pl-9 pr-9 text-sm max-md:min-h-11"
              aria-label={searchPlaceholder}
            />
            {q !== "" ? (
              <button
                type="button"
                className="absolute right-2 inline-flex size-7 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-foreground/[.06] hover:text-foreground"
                aria-label="Clear search"
                onClick={clearSearch}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </label>

          {filters.length > 0 ? (
            <div className="relative">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-10 gap-1.5 max-md:min-h-11"
                onClick={() => setFiltersOpen((v) => !v)}
              >
                <Filter className="size-4" aria-hidden />
                Filter
                {activeFilterChips.length > 0 ? (
                  <span className="rounded-full bg-foreground px-1.5 text-[11px] text-background">
                    {activeFilterChips.length}
                  </span>
                ) : null}
              </Button>
              {filtersOpen ? (
                <div className="absolute left-0 z-30 mt-1 w-64 rounded-[12px] border border-border bg-popover p-3 shadow-med">
                  <div className="flex flex-col gap-3">
                    {filters.map((f) => (
                      <label key={f.id} className="flex flex-col gap-1 text-sm">
                        <span className="text-muted-foreground">{f.label}</span>
                        <select
                          className="uv-field h-10 text-sm"
                          value={searchParams.get(f.id) ?? ""}
                          onChange={(e) =>
                            replaceParams({
                              [f.id]: e.target.value || null,
                              page: "1",
                            })
                          }
                        >
                          <option value="">All</option>
                          {f.options.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const clear: Record<string, string | null> = {
                          page: "1",
                        };
                        for (const f of filters) clear[f.id] = null;
                        replaceParams(clear);
                        setFiltersOpen(false);
                      }}
                    >
                      Clear filters
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {enableColumnsMenu ? (
            <div className="relative">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-10 gap-1.5 max-md:min-h-11"
                onClick={() => setColumnsOpen((v) => !v)}
              >
                <Columns3 className="size-4" aria-hidden />
                Columns
              </Button>
              {columnsOpen ? (
                <div className="absolute left-0 z-30 mt-1 w-56 rounded-[12px] border border-border bg-popover p-2 shadow-med">
                  {columns.map((c) => (
                    <label
                      key={c.id}
                      className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2 py-1.5 text-sm hover:bg-foreground/[.06]"
                    >
                      <input
                        type="checkbox"
                        checked={!hidden.has(c.id)}
                        onChange={() => toggleHidden(c.id)}
                      />
                      {c.header}
                    </label>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {enableExport ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-10 gap-1.5 max-md:min-h-11"
              onClick={() => void exportCsv()}
              disabled={sortedRows.length === 0 || exporting}
              title={`Exports all ${total} matching rows`}
            >
              <Download className="size-4" aria-hidden />
              {exporting ? "Exporting…" : exportFailed ? "Export failed, try again" : "Export"}
            </Button>
          ) : null}

          {enableCustomize ? (
            <div className="relative">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-10 gap-1.5 max-md:min-h-11"
                onClick={() => setCustomizeOpen((v) => !v)}
              >
                <Settings2 className="size-4" aria-hidden />
                Customize
              </Button>
              {customizeOpen ? (
                <div className="absolute left-0 z-30 mt-1 w-56 rounded-[12px] border border-border bg-popover p-3 shadow-med">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    Density
                  </p>
                  <div className="flex gap-2">
                    {(["comfortable", "compact"] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={cn(
                          "db-press rounded-[8px] border px-2.5 py-1.5 text-xs capitalize",
                          density === d
                            ? "border-foreground bg-foreground text-background"
                            : "border-border",
                        )}
                        onClick={() => {
                          setDensity(d);
                          savePrefs(tableId, {
                            hidden: [...hidden],
                            density: d,
                            pageSize,
                          });
                        }}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {toolbarEnd}
        </div>

        {primaryAction ? (
          <div className="flex shrink-0 items-center gap-2">{primaryAction}</div>
        ) : null}
      </div>

      {activeFilterChips.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {activeFilterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className="db-press inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-card px-2.5 text-xs"
              onClick={() => replaceParams({ [chip.id]: null, page: "1" })}
            >
              {chip.label}: {chip.valueLabel}
              <X className="size-3.5" aria-hidden />
            </button>
          ))}
          <button
            type="button"
            className="text-xs text-muted-foreground underline-offset-2 hover:underline"
            onClick={() => {
              const clear: Record<string, string | null> = { page: "1" };
              for (const f of filters) clear[f.id] = null;
              replaceParams(clear);
            }}
          >
            Clear all
          </button>
        </div>
      ) : null}

      {selected.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-border bg-brand-soft px-3 py-2 text-sm">
          <span className="font-medium">{selected.size} selected</span>
          {bulkActions.map((a) => (
            <Button
              key={a.id}
              type="button"
              size="sm"
              variant={a.destructive ? "destructive" : "secondary"}
              className="h-9"
              onClick={() => void a.onClick([...selected])}
            >
              {a.label}
            </Button>
          ))}
          <button
            type="button"
            className="ml-auto text-xs underline-offset-2 hover:underline"
            onClick={() => setSelected(new Set())}
          >
            Clear
          </button>
        </div>
      ) : null}

      <div
        className={cn(
          "overflow-hidden rounded-[12px] border border-border bg-card",
          pending && "db-loading-hold-results",
        )}
      >
        {total === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <p className="text-base font-medium text-foreground">
              {hasActiveFilters ? filteredEmptyTitle : emptyTitle}
            </p>
            <p className="text-sm text-muted-foreground">
              {hasActiveFilters
                ? "Try a different search or clear filters."
                : emptyBody}
            </p>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  const clear: Record<string, string | null> = {
                    q: null,
                    page: "1",
                  };
                  for (const f of filters) clear[f.id] = null;
                  lastWrittenQ.current = "";
                  setQ("");
                  replaceParams(clear);
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="relative hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead className="sticky top-0 z-10 bg-card">
                  <tr className="border-b border-border text-left">
                    {selectable ? (
                      <th className="w-10 px-3">
                        <input
                          type="checkbox"
                          aria-label="Select all on page"
                          checked={allSelected}
                          ref={(el) => {
                            if (el)
                              el.indeterminate = someSelected && !allSelected;
                          }}
                          onChange={() => {
                            setSelected((prev) => {
                              if (allSelected) return new Set();
                              return new Set([...prev, ...allIds]);
                            });
                          }}
                        />
                      </th>
                    ) : null}
                    {visibleColumns.map((col) => {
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
                            col.align === "right" && "text-right",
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
                              <span aria-hidden className="text-[10px] opacity-60">
                                {sortId === col.id
                                  ? sortDir === "asc"
                                    ? "↑"
                                    : "↓"
                                  : "↕"}
                              </span>
                            </button>
                          ) : (
                            col.header
                          )}
                        </th>
                      );
                    })}
                    {rowActions ? (
                      <th className="w-12 px-3 text-right text-[13px] font-medium text-muted-foreground">
                        <span className="sr-only">Actions</span>
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row) => {
                    const id = rowKey(row);
                    return (
                      <tr
                        key={id}
                        className="border-b border-border last:border-b-0 transition-colors duration-[100ms] hover:bg-foreground/[.04]"
                      >
                        {selectable ? (
                          <td className={cn("px-3", rowH)}>
                            <input
                              type="checkbox"
                              aria-label={`Select row ${id}`}
                              checked={selected.has(id)}
                              onChange={() => {
                                setSelected((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(id)) next.delete(id);
                                  else next.add(id);
                                  return next;
                                });
                              }}
                            />
                          </td>
                        ) : null}
                        {visibleColumns.map((col) => (
                          <td
                            key={col.id}
                            className={cn(
                              "px-4 align-middle text-foreground",
                              rowH,
                              col.align === "right" && "text-right",
                              col.className,
                            )}
                          >
                            {col.cell(row)}
                          </td>
                        ))}
                        {rowActions ? (
                          <td className={cn("px-3 text-right", rowH)}>
                            {rowActions(row)}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="flex flex-col gap-2 p-3 md:hidden">
              {sortedRows.map((row) => {
                const id = rowKey(row);
                return (
                  <li
                    key={id}
                    className="rounded-[10px] border border-border bg-card p-3"
                  >
                    {selectable ? (
                      <label className="mb-2 flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={selected.has(id)}
                          onChange={() => {
                            setSelected((prev) => {
                              const next = new Set(prev);
                              if (next.has(id)) next.delete(id);
                              else next.add(id);
                              return next;
                            });
                          }}
                        />
                        Select
                      </label>
                    ) : null}
                    {mobileCard ? (
                      mobileCard(row)
                    ) : (
                      <div className="flex flex-col gap-2">
                        {primaryCol ? (
                          <div className="text-base font-medium">
                            {primaryCol.cell(row)}
                          </div>
                        ) : null}
                        {visibleColumns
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
                        {rowActions ? (
                          <div className="pt-1">{rowActions(row)}</div>
                        ) : null}
                      </div>
                    )}
                  </li>
                );
              })}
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
                onChange={(e) => {
                  const next = Number(e.target.value);
                  savePrefs(tableId, {
                    hidden: [...hidden],
                    density,
                    pageSize: next,
                  });
                  replaceParams({ pageSize: String(next), page: "1" });
                }}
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
                onClick={() => replaceParams({ page: String(page - 1) })}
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
                onClick={() => replaceParams({ page: String(page + 1) })}
              >
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DataTableLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="font-medium text-foreground underline-offset-2 hover:underline"
    >
      {children}
    </Link>
  );
}
