"use client";

import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3, Download, LayoutGrid, Search, Table2 } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { downloadCsv, toCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { searchRows, sortRows } from "./filter-rows";

export type DataListCell = {
  /** Plain value: what search looks in and what the export holds. */
  v: string | number | null | undefined;
  /** How it looks on screen, when plain text is not enough. */
  node?: ReactNode;
  /** Order by this instead of `v`, e.g. an ISO date behind a dd/mm/yyyy text. */
  sort?: string | number | null;
};

export type DataListRow = {
  id: string;
  cells: Record<string, DataListCell>;
  /** The row as a card. When given, the list opens as cards with a switch to the table. */
  card?: ReactNode;
  /** Opened under the row, across the whole table. Leave out while closed. */
  detail?: ReactNode;
  /** Extra words to find the row by. Not exported. */
  keywords?: string;
};

export type DataListColumn = {
  id: string;
  header: string;
  align?: "left" | "right";
  /** Off until switched on under Columns. */
  hiddenByDefault?: boolean;
  /** Buttons and links: always shown, never exported or sorted. */
  actions?: boolean;
};

type Prefs = { hidden?: string[]; pageSize?: number; view?: "cards" | "table" };

const SIZES = [10, 25, 50, 100];
const storeKey = (id: string) => `datalist:${id}`;

function readPrefs(id: string): Prefs | null {
  try {
    return JSON.parse(localStorage.getItem(storeKey(id)) ?? "null") as Prefs | null;
  } catch {
    return null;
  }
}

const TOOL =
  "inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-medium transition-colors hover:border-brand/50 hover:text-brand disabled:opacity-50";

/** Button words give way to the icon alone where the list is narrow; screen readers still get them. */
const LABEL = "sr-only @min-[23rem]:not-sr-only";

/**
 * A table or card list with search, export, pages and a choice of columns.
 * All rows are given at once, from a server page or a client component.
 * For lists too long to load whole, use DataTable, which pages on the server.
 */
export function DataList({
  listId,
  label,
  columns,
  rows,
  empty,
  toolbarEnd,
  cardsClassName = "flex flex-col gap-3",
  className,
}: {
  /** Remembers this list's columns and page size; also the export's file name. */
  listId: string;
  /** Names the list for screen readers. */
  label: string;
  columns: DataListColumn[];
  rows: DataListRow[];
  /** Shown instead of the list when there are no rows at all. */
  empty?: ReactNode;
  toolbarEnd?: ReactNode;
  cardsClassName?: string;
  className?: string;
}) {
  const t = useT();
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const hasCards = rows.some((r) => r.card !== undefined);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [view, setView] = useState<"cards" | "table">("cards");
  const [hidden, setHidden] = useState(() => new Set(columns.filter((c) => c.hiddenByDefault).map((c) => c.id)));
  const [sort, setSort] = useState<{ id: string; dir: "asc" | "desc" } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const prefs = readPrefs(listId);
    if (!prefs) return;
    // Saved choices live in this browser, so they can only be read after the first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (prefs.hidden) setHidden(new Set(prefs.hidden));
    if (prefs.pageSize && SIZES.includes(prefs.pageSize)) setPageSize(prefs.pageSize);
    if (prefs.view) setView(prefs.view);
  }, [listId]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menuOpen]);

  function save(patch: Prefs) {
    try {
      localStorage.setItem(storeKey(listId), JSON.stringify({ hidden: [...hidden], pageSize, view, ...patch }));
    } catch {
      /* private window: the choice lasts for this visit */
    }
  }

  const found = useMemo(() => sortRows(searchRows(rows, query), sort?.id ?? null, sort?.dir ?? "asc"), [rows, query, sort]);
  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  const current = Math.min(page, pages);
  const from = (current - 1) * pageSize;
  const shown = found.slice(from, from + pageSize);
  const visible = columns.filter((c) => c.actions || !hidden.has(c.id));
  const dataColumns = columns.filter((c) => !c.actions);
  const asCards = hasCards && view === "cards";

  function toggleColumn(id: string) {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else if (dataColumns.filter((c) => !next.has(c.id)).length > 1) next.add(id);
    setHidden(next);
    save({ hidden: [...next] });
  }

  function exportRows() {
    const cols = visible.filter((c) => !c.actions);
    const day = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10).split("-").reverse().join("-");
    downloadCsv(
      `${listId}-${day}`,
      toCsv(
        cols.map((c) => c.header),
        found.map((r) => cols.map((c) => r.cells[c.id]?.v)),
      ),
    );
  }

  if (rows.length === 0) return <>{empty ?? <p className="text-sm text-muted-foreground">{t("table.empty")}</p>}</>;

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)} data-slot="data-list">
      <div className="@container relative z-20">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative w-full min-w-0 @min-[36rem]:w-auto @min-[36rem]:max-w-xs @min-[36rem]:flex-1">
            <span className="sr-only">
              {t("table.search")} {label}
            </span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={t("table.search")}
              className="uv-field h-10 w-full pl-9 text-sm"
            />
          </label>
          {hasCards ? (
            <div role="group" className="inline-flex h-10 rounded-xl border border-border bg-card p-1">
              {(["cards", "table"] as const).map((v) => {
                const Icon = v === "cards" ? LayoutGrid : Table2;
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    onClick={() => {
                      setView(v);
                      save({ view: v });
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium",
                      view === v ? "bg-brand-soft text-brand-ink" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="size-4" aria-hidden /> {t(v === "cards" ? "table.cardsView" : "table.tableView")}
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="relative" ref={menuRef}>
            <button type="button" className={TOOL} aria-expanded={menuOpen} aria-controls={menuId} onClick={() => setMenuOpen((o) => !o)}>
              <Columns3 className="size-4 text-hue-lavender" aria-hidden />
              <span className={LABEL}>{t("table.columns")}</span>
            </button>
            {menuOpen ? (
              <div
                id={menuId}
                className="absolute left-0 z-30 mt-1 max-h-80 w-56 overflow-y-auto rounded-xl border border-border bg-popover p-2 shadow-med"
              >
                {dataColumns.map((c) => (
                  <label key={c.id} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-muted">
                    <input type="checkbox" checked={!hidden.has(c.id)} onChange={() => toggleColumn(c.id)} />
                    {c.header}
                  </label>
                ))}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            className={TOOL}
            onClick={exportRows}
            disabled={found.length === 0}
            title={t("table.exportNote", { count: found.length })}
          >
            <Download className="size-4 text-hue-sky" aria-hidden />
            <span className={LABEL}>{t("table.export")}</span>
          </button>
          {toolbarEnd ? <div className="ml-auto flex items-center gap-2">{toolbarEnd}</div> : null}
        </div>
      </div>

      {found.length === 0 ? (
        <p className="uv-panel p-6 text-center text-sm text-muted-foreground">{t("table.noMatch")}</p>
      ) : asCards ? (
        <ul className={cardsClassName} aria-label={label}>
          {shown.map((r) => (
            <li key={r.id} className="min-w-0">
              {r.card}
            </li>
          ))}
        </ul>
      ) : (
        <div className="relative overflow-x-auto rounded-2xl border border-border bg-card" tabIndex={0} role="region" aria-label={label}>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                {visible.map((c) => {
                  const on = sort?.id === c.id ? sort.dir : null;
                  const Arrow = on === "desc" ? ArrowDown : ArrowUp;
                  return (
                    <th
                      key={c.id}
                      scope="col"
                      aria-sort={on === "asc" ? "ascending" : on === "desc" ? "descending" : undefined}
                      className={cn(
                        "px-3 py-2.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground",
                        c.align === "right" && "text-right",
                      )}
                    >
                      {c.actions ? (
                        <span className="sr-only">{c.header}</span>
                      ) : (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 hover:text-foreground"
                          onClick={() =>
                            setSort(on === "asc" ? { id: c.id, dir: "desc" } : on === "desc" ? null : { id: c.id, dir: "asc" })
                          }
                        >
                          {c.header}
                          {on ? <Arrow className="size-3.5 text-brand" aria-hidden /> : null}
                        </button>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((r) => (
                <Fragment key={r.id}>
                  <tr className="hover:bg-muted/40">
                    {visible.map((c) => (
                      <td key={c.id} className={cn("px-3 py-2.5 align-middle", c.align === "right" && "text-right tabular-nums")}>
                        {r.cells[c.id]?.node ?? r.cells[c.id]?.v ?? "—"}
                      </td>
                    ))}
                  </tr>
                  {r.detail ? (
                    <tr>
                      <td colSpan={visible.length} className="bg-muted/30 p-3">
                        {r.detail}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted-foreground">
        <p aria-live="polite" className="tabular-nums">
          {found.length === 0 ? "0" : `${from + 1}–${from + shown.length}`} / {found.length}
        </p>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2">
            {t("table.perPage")}
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
                save({ pageSize: Number(e.target.value) });
              }}
              className="uv-field h-9 w-auto py-0 text-sm"
            >
              {SIZES.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={cn(TOOL, "h-9 px-2")}
            aria-label={t("table.previousPage")}
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="tabular-nums">
            {current} / {pages}
          </span>
          <button
            type="button"
            className={cn(TOOL, "h-9 px-2")}
            aria-label={t("table.nextPage")}
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
