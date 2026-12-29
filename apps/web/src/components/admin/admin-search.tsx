"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import {
  Building2,
  CornerDownLeft,
  FileText,
  LayoutPanelTop,
  ListFilter,
  NotebookPen,
  PersonStanding,
  Plus,
  Search,
  SlidersHorizontal,
  Stethoscope,
  Ticket,
  TicketPercent,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { AdminSearchHit, AdminSearchKind } from "@docbook/business-logic";
import type { AdminPart } from "@/lib/admin-search-parts";
import { useT } from "@/components/i18n/locale-provider";
import { navGroupsFor, type NavFeature } from "@/components/layout/nav-config";
import { bestMatches, matchScore } from "@/lib/admin-search-match";
import { HUE_TILE, hueFor, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** What to scroll to once the page is open: an element id, or a heading. */
type Jump = Pick<AdminPart, "anchor" | "heading">;

type Row = {
  key: string;
  title: string;
  detail?: string;
  href: string;
  icon: LucideIcon;
  hue: Hue;
  jump?: Jump;
};
type Group = { title: string; rows: Row[] };

const KIND: Record<AdminSearchKind, { title: string; icon: LucideIcon; hue: Hue }> = {
  doctor: { title: "Doctors", icon: Stethoscope, hue: "teal" },
  clinic: { title: "Clinics", icon: Building2, hue: "lavender" },
  user: { title: "Users", icon: Users, hue: "sky" },
  problem: { title: "Problems", icon: PersonStanding, hue: "peach" },
  speciality: { title: "Prices", icon: Zap, hue: "amber" },
  page: { title: "Website pages", icon: FileText, hue: "mint" },
  article: { title: "Health articles", icon: NotebookPen, hue: "rose" },
  coupon: { title: "Coupons", icon: TicketPercent, hue: "amber" },
  ticket: { title: "Support tickets", icon: Ticket, hue: "peach" },
};
const PART: Record<AdminPart["kind"], { icon: LucideIcon; hue: Hue }> = {
  action: { icon: Plus, hue: "mint" },
  section: { icon: LayoutPanelTop, hue: "sky" },
  setting: { icon: SlidersHorizontal, hue: "lavender" },
};

/** Lists that can be opened already filtered by the words typed. */
const LISTS: [string, string][] = [
  ["/admin/appointments", "Appointments"],
  ["/admin/payments", "Payments"],
  ["/admin/audit", "Audit log"],
];

/** Scroll to one part of the page just opened, once it has loaded, and mark it for a moment. */
function showPart(part: Jump, path: string) {
  const until = Date.now() + 8000;
  const find = () => {
    if (part.anchor) return document.getElementById(part.anchor);
    const headings = document.querySelectorAll<HTMLElement>("main h1, main h2, main h3, main h4");
    return [...headings].find((h) => h.textContent?.trim().startsWith(part.heading!)) ?? null;
  };
  const look = () => {
    const el = window.location.pathname + window.location.search === path ? find() : null;
    if (!el) {
      if (Date.now() < until) window.setTimeout(look, 120);
      return;
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    if (part.anchor) el.querySelector<HTMLElement>("input, select, textarea, button")?.focus({ preventScroll: true });
    el.classList.add("db-found");
    window.setTimeout(() => el.classList.remove("db-found"), 2600);
  };
  window.setTimeout(look, 60);
}

/** Search for the whole admin panel: pages, what is inside them, and records. Ctrl+K or Cmd+K. */
export function AdminSearch({ features }: { features: NavFeature[] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      // Text editors use the same keys to add a link.
      if (e.defaultPrevented || (e.target instanceof HTMLElement && e.target.isContentEditable)) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Search the admin panel"
        aria-keyshortcuts="Control+K Meta+K"
        className="db-press ml-auto inline-flex size-10 shrink-0 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground md:mx-2 md:h-9 md:w-auto md:max-w-md md:flex-1 md:justify-start md:px-3.5 lg:mx-6"
      >
        <Search className="size-4 shrink-0 text-primary" aria-hidden />
        <span className="hidden min-w-0 flex-1 truncate text-left md:block">Search the admin panel</span>
        <kbd className="hidden shrink-0 rounded-md border border-border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium lg:block">
          Ctrl K
        </kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="db-modal-backdrop fixed inset-0 z-50 bg-black/40" />
        <Dialog.Viewport className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-4 sm:pt-[10vh]">
          <Dialog.Popup className="db-modal-panel pointer-events-auto flex max-h-[min(40rem,calc(100dvh-1.5rem))] w-full max-w-2xl flex-col overflow-hidden rounded-[20px] border border-border bg-background shadow-high outline-none">
            <Dialog.Title className="sr-only">Search the admin panel</Dialog.Title>
            <SearchBox features={features} close={() => setOpen(false)} />
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

let savedParts: AdminPart[] | null = null;

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

function SearchBox({ features, close }: { features: NavFeature[]; close: () => void }) {
  const t = useT();
  const router = useRouter();
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [parts, setParts] = useState<AdminPart[]>(savedParts ?? []);
  const [found, setFound] = useState<{ q: string; hits: AdminSearchHit[]; failed?: boolean }>({ q: "", hits: [] });
  const [active, setActive] = useState(0);
  const q = query.trim();

  useEffect(() => {
    if (savedParts) return;
    const stop = new AbortController();
    getJson<{ parts: AdminPart[] }>("/api/v1/admin/search", stop.signal)
      .then((body) => {
        savedParts = body.parts;
        setParts(body.parts);
      })
      .catch(() => {});
    return () => stop.abort();
  }, []);

  useEffect(() => {
    if (q.length < 2) return;
    const stop = new AbortController();
    const timer = window.setTimeout(() => {
      getJson<{ results: AdminSearchHit[] }>(`/api/v1/admin/search?q=${encodeURIComponent(q)}`, stop.signal)
        .then((body) => setFound({ q, hits: body.results }))
        .catch(() => {
          if (!stop.signal.aborted) setFound({ q, hits: [], failed: true });
        });
    }, 200);
    return () => {
      window.clearTimeout(timer);
      stop.abort();
    };
  }, [q]);

  const pages = useMemo(
    () =>
      navGroupsFor("admin", { features }).flatMap((g) =>
        g.items.map((i) => ({
          row: {
            key: i.href,
            title: i.labelKey ? t(i.labelKey) : i.label,
            detail: g.label,
            href: i.href,
            icon: i.icon,
            hue: hueFor(i.href),
          },
          words: `${i.label} ${g.label}`,
        })),
      ),
    [features, t],
  );

  const groups = useMemo((): Group[] => {
    const inMenu = new Set(pages.map((p) => p.row.href));
    const partRow = (p: AdminPart): Row => ({
      key: `${p.kind}:${p.href}:${p.anchor ?? p.label}`,
      title: p.label,
      detail: p.where,
      href: p.href,
      jump: p.anchor || p.heading ? { anchor: p.anchor, heading: p.heading } : undefined,
      ...PART[p.kind],
    });
    const shownParts = parts.filter((p) => inMenu.has(p.page));
    if (!q) {
      return [
        { title: "Quick actions", rows: shownParts.filter((p) => p.kind === "action").map(partRow) },
        { title: "Pages", rows: pages.map((p) => p.row) },
      ].filter((g) => g.rows.length);
    }
    const inside = (kinds: AdminPart["kind"][], limit: number) =>
      bestMatches(
        shownParts.filter((p) => kinds.includes(p.kind)),
        q,
        (p) => [p.label, `${p.where} ${p.words ?? ""}`],
        limit,
      ).map(partRow);
    const hits = q.length < 2 ? [] : found.hits;
    const records = (Object.keys(KIND) as AdminSearchKind[]).map((kind) => ({
      title: KIND[kind].title,
      rows: hits
        .filter((h) => h.kind === kind)
        .sort((x, y) => matchScore(q, y.title) - matchScore(q, x.title))
        .map((h): Row => ({
          key: `${kind}:${h.id}`,
          title: h.title,
          detail: h.detail,
          href: h.href,
          icon: KIND[kind].icon,
          hue: KIND[kind].hue,
          jump: kind === "speciality" ? { heading: "Prices" } : undefined,
        })),
    }));
    return [
      { title: "Pages", rows: bestMatches(pages, q, (p) => [p.row.title, p.words], 6).map((p) => p.row) },
      { title: "Inside pages", rows: inside(["action", "section"], 8) },
      { title: "Settings", rows: inside(["setting"], 10) },
      ...records,
      {
        title: "Look in a list",
        rows: LISTS.map(([href, name]): Row => ({
          key: `list:${href}`,
          title: `${name} with “${q}”`,
          href: `${href}?q=${encodeURIComponent(q)}`,
          icon: ListFilter,
          hue: "sky",
        })),
      },
    ].filter((g) => g.rows.length);
  }, [pages, parts, q, found]);

  const rows = groups.flatMap((g) => g.rows);
  const current = Math.min(active, rows.length - 1);
  const loading = q.length >= 2 && found.q !== q;

  function go(row: Row) {
    close();
    router.push(row.href);
    if (row.jump) showPart(row.jump, row.href);
  }

  function move(to: number) {
    const next = (to + rows.length) % rows.length;
    setActive(next);
    listRef.current?.querySelector(`[data-i="${next}"]`)?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!rows.length || e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") move(current + 1);
    else if (e.key === "ArrowUp") move(current - 1);
    else if (e.key === "Enter") go(rows[current]!);
    else return;
    e.preventDefault();
  }

  const starts = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.rows.length, 0));

  return (
    <>
      <div className="flex items-center gap-3 border-b border-border px-4">
        <Search className={cn("size-5 shrink-0 text-primary", loading && "opacity-50")} aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={rows.length ? `${listId}-${current}` : undefined}
          aria-label="Search pages, settings, doctors, clinics and users"
          placeholder="Search pages, settings, doctors, users…"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          maxLength={80}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            listRef.current?.scrollTo({ top: 0 });
          }}
          onKeyDown={onKeyDown}
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <Dialog.Close className="shrink-0 rounded-md border border-border bg-muted px-2 py-1 text-xs font-medium text-muted-foreground hover:text-foreground">
          Close
        </Dialog.Close>
      </div>
      <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {groups.map((g, gi) => (
          <div key={g.title} role="group" aria-label={g.title} className="pb-1.5">
            <p aria-hidden className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground">
              {g.title}
            </p>
            {g.rows.map((row, ri) => {
              const i = starts[gi]! + ri;
              return (
                <div
                  key={row.key}
                  id={`${listId}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={i === current}
                  onMouseMove={() => i !== current && setActive(i)}
                  onClick={() => go(row)}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2", i === current && "bg-primary/10")}
                >
                  <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-lg", HUE_TILE[row.hue])}>
                    <row.icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{row.title}</span>
                    {row.detail ? <span className="block truncate text-xs text-muted-foreground">{row.detail}</span> : null}
                  </span>
                  {i === current ? <CornerDownLeft className="size-4 shrink-0 text-muted-foreground" aria-hidden /> : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2 text-xs text-muted-foreground">
        <p role="status" className="truncate">
          {found.failed && found.q === q
            ? "Doctors, users and other records could not be searched. Try again."
            : loading
              ? "Searching…"
              : q
                ? `${rows.length} ${rows.length === 1 ? "result" : "results"}`
                : "Type to search everything"}
        </p>
        <p aria-hidden className="hidden shrink-0 items-center gap-3 sm:flex">
          <Keys>↑ ↓</Keys> move <Keys>Enter</Keys> open <Keys>Esc</Keys> close
        </p>
      </div>
    </>
  );
}

function Keys({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-sans font-medium">{children}</kbd>;
}
