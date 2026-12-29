"use client";

import Link from "next/link";
import { Reorder, useDragControls } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  FlaskConical,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Image as ImageIcon,
  Images,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  ListChecks,
  ListOrdered,
  Loader2,
  Mail,
  Map as MapIcon,
  Megaphone,
  Minus,
  Monitor,
  MousePointerClick,
  Play,
  Plus,
  Quote,
  Redo2,
  Rows3,
  Search,
  Settings2,
  Shield,
  Smartphone,
  HeartPulse,
  Route,
  GalleryHorizontalEnd,
  BriefcaseMedical,
  Sparkles,
  Table,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Users,
  X,
  type LucideIcon,
  MessageCircle,
} from "lucide-react";
import { LOCALE_LABELS, LOCALES, type Locale } from "@docbook/i18n";
import {
  SECTION_DEFS,
  SECTION_GROUP_LABELS,
  checkDoc,
  addMissingHomeSections,
  applyHomePhotos,
  createSection,
  getSectionDef,
  missingHomeSections,
  newId,
  type Background,
  type DocIssue,
  type PageDoc,
  type Section,
  type SectionDef,
} from "@docbook/business-logic/page-builder";
import { cn } from "@/lib/utils";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";
import { RENDERABLE_TYPES } from "../renderable";
import { FieldEditor, FieldLabel, Segmented, Toggle, inputCls } from "./field-editors";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDateTime, formatDateKey } from "@/lib/format-ist";

// ── types ───────────────────────────────────────────────────────────────

export type BuilderInitial = {
  page: {
    id: string;
    slug: string;
    title: string;
    category: string;
    status: string;
    version: number;
    publishedAt: string | null;
    updatedAt: string;
    scheduledAt: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
    ogImageUrl: string | null;
  };
  draft: PageDoc;
  hasUnpublishedChanges: boolean;
  isPublished: boolean;
};

type SaveState = "saved" | "dirty" | "saving" | "error" | "conflict";
type Device = "desktop" | "tablet" | "mobile";
type LeftTab = "sections" | "page" | "test" | "insights" | "history" | "checks";

/** Swap the live sections with variant B (the builder edits B "in place"). */
function swapVariant(d: PageDoc): PageDoc {
  if (!d.experiment) return d;
  return { ...d, sections: d.experiment.variantB, experiment: { ...d.experiment, variantB: d.sections } };
}

const DEVICE_WIDTH: Record<Device, number | null> = { desktop: null, tablet: 820, mobile: 390 };

const SECTION_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  megaphone: Megaphone,
  rows: Rows3,
  "layout-grid": LayoutGrid,
  "bar-chart": BarChart3,
  users: Users,
  map: MapIcon,
  building: Building2,
  "list-ordered": ListOrdered,
  shield: Shield,
  "layout-dashboard": LayoutDashboard,
  quote: Quote,
  table: Table,
  "badge-indian-rupee": BarChart3,
  type: Type,
  image: ImageIcon,
  "help-circle": CircleHelp,
  play: Play,
  images: Images,
  minus: Minus,
  "mouse-pointer-click": MousePointerClick,
  mail: Mail,
  smartphone: Smartphone,
  "heart-pulse": HeartPulse,
  route: Route,
  slides: GalleryHorizontalEnd,
  "briefcase-medical": BriefcaseMedical,
  "message-circle": MessageCircle,
};

function SectionGlyph({ def, className }: { def?: SectionDef; className?: string }) {
  const Icon = (def && SECTION_ICONS[def.icon]) || LayoutGrid;
  return <Icon className={className} aria-hidden />;
}

const BACKGROUNDS: Array<{ value: Background; label: string; swatch: string }> = [
  { value: "page", label: "Page", swatch: "repeating-linear-gradient(45deg,#f3f9f7 0 6px,#e5eeec 6px 7px)" },
  { value: "white", label: "White", swatch: "#ffffff" },
  { value: "mint", label: "Mint", swatch: "#e9f6f2" },
  { value: "sky", label: "Sky", swatch: "#eaf3fb" },
  { value: "warm", label: "Sand", swatch: "#fbf5ec" },
  { value: "brand", label: "Accent tint", swatch: "#dcf1ec" },
  { value: "gradient", label: "Soft gradient", swatch: "linear-gradient(135deg,#d6f1ea,#dcebfa,#e9e6fb)" },
  { value: "dark", label: "Deep teal", swatch: "#0f2e2c" },
];

const ACCENTS = [
  { value: "teal", label: "Teal", swatch: "#0e7c74" },
  { value: "blue", label: "Blue", swatch: "#2563b8" },
  { value: "violet", label: "Violet", swatch: "#6553c8" },
  { value: "green", label: "Green", swatch: "#2f7d4f" },
] as const;

/** Fields that only matter for some settings of the same section. */
function fieldVisible(type: string, key: string, props: Record<string, unknown>): boolean {
  if (type === "hero") {
    const v = props.variant ?? "care";
    if (key === "image") return v === "split";
    if (key === "videoUrl" || key === "poster") return v === "video";
    if (key === "primaryCta") return props.showSearch === false;
  }
  if ((type === "specialityGrid" || type === "specialityTicker") && key === "specialities") return props.source === "custom";
  if (type === "specialityGrid" && key === "count") return true;
  if (type === "stats" && key === "items") return props.mode === "manual";
  if (type === "doctorCarousel") {
    if (key === "speciality") return props.source === "speciality";
    if (key === "city") return props.source === "city";
    if (key === "doctors") return props.source === "manual";
  }
  return true;
}

function summary(s: Section, locale: Locale): string {
  if (s.note) return s.note;
  const p = s.props;
  for (const key of ["headline", "title", "text"]) {
    const v = p[key];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const o = v as Record<string, string>;
      const t = (o[locale] || o.en || "").replace(/\*/g, "").trim();
      if (t) return t;
    }
  }
  return "";
}

function fmtTime(iso: string | Date | null): string {
  if (!iso) return "";
  return formatDateTime(iso);
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const json = (await res.json().catch(() => ({}))) as T & { message?: string; code?: string };
  if (!res.ok) {
    const err = new Error(json.message ?? `Request failed (${res.status}).`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return json;
}

// ── main ────────────────────────────────────────────────────────────────

export function BuilderApp({ initial }: { initial: BuilderInitial }) {
  const slug = initial.page.slug;
  const base = `/api/v1/admin/cms/builder/${encodeURIComponent(slug)}`;
  const publicPath =
    initial.page.category === "template" ? null : initial.page.category === "home" || slug === "frontpage" ? "/" : `/pages/${slug}`;

  const [doc, setDoc] = useState<PageDoc>(initial.draft);
  const [meta, setMeta] = useState(initial.page);
  const [published, setPublished] = useState({ has: initial.isPublished, changes: initial.hasUnpublishedChanges });
  // Undo history lives in refs (read synchronously); `histTick` re-renders the buttons.
  const pastRef = useRef<PageDoc[]>([]);
  const futureRef = useRef<PageDoc[]>([]);
  const [{ canUndo, canRedo }, setHist] = useState({ canUndo: false, canRedo: false });
  const syncHist = () => setHist({ canUndo: pastRef.current.length > 0, canRedo: futureRef.current.length > 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>("saved");
  const [device, setDevice] = useState<Device>("desktop");
  const [locale, setLocale] = useState<Locale>("en");
  const [leftTab, setLeftTab] = useState<LeftTab>("sections");
  const [adding, setAdding] = useState<{ at: number } | null>(null);
  const [dialog, setDialog] = useState<null | "publish" | "schedule">(null);
  const [toast, setToast] = useState<{ text: string; tone?: "error" } | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const docRef = useRef(doc);
  // A/B: while editing version B, `doc` holds B as its sections; storage order is restored on save.
  const editingBRef = useRef(false);
  const [editingB, setEditingB] = useState(false);
  const showingB = editingB && Boolean(doc.experiment);
  const updatedAtRef = useRef(meta.updatedAt);
  const saveTimer = useRef<number | null>(null);
  const inflight = useRef<Promise<void> | null>(null);
  const lastCoalesce = useRef<{ key: string; at: number } | null>(null);
  const issues = useMemo(() => checkDoc(doc), [doc]);
  const errors = issues.filter((i) => i.level === "error");
  const selected = doc.sections.find((s) => s.id === selectedId) ?? null;
  const isHomePage = meta.category === "home" || slug === "frontpage";
  const photosReady = useMemo(() => isHomePage && applyHomePhotos(doc) !== doc, [isHomePage, doc]);
  const missingHome = useMemo(() => (isHomePage ? missingHomeSections(doc) : []), [isHomePage, doc]);

  const flash = useCallback((text: string, tone?: "error") => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const postToPreview = useCallback((msg: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage(msg, window.location.origin);
  }, []);

  // ── saving ──
  const saveNow = useCallback(async () => {
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (inflight.current) await inflight.current;
    const stored = editingBRef.current ? swapVariant(docRef.current) : docRef.current;
    const body = JSON.stringify({ doc: stored, expectedUpdatedAt: updatedAtRef.current });
    setSave("saving");
    const run = (async () => {
      try {
        const state = await api<BuilderInitial>(base, { method: "PUT", body });
        updatedAtRef.current = state.page.updatedAt as unknown as string;
        setMeta((m) => ({ ...m, updatedAt: state.page.updatedAt as unknown as string }));
        setPublished({ has: state.isPublished, changes: state.hasUnpublishedChanges });
        setSave((s) => (s === "saving" ? "saved" : s));
        setRefreshing(true);
        postToPreview({ type: "cms:refresh" });
        window.setTimeout(() => setRefreshing(false), 900);
      } catch (e) {
        const status = (e as { status?: number }).status;
        setSave(status === 409 ? "conflict" : "error");
        flash(e instanceof Error ? e.message : "Could not save.", "error");
      }
    })();
    inflight.current = run;
    await run;
    inflight.current = null;
  }, [base, flash, postToPreview]);

  const scheduleSave = useCallback(() => {
    setSave("dirty");
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void saveNow(), 900);
  }, [saveNow]);

  /** Apply a change with undo history. Typing in one field coalesces into one undo step. */
  const update = useCallback(
    (fn: (d: PageDoc) => PageDoc, coalesceKey?: string) => {
      const prev = docRef.current;
      const next = fn(prev);
      if (next === prev) return;
      const now = Date.now();
      const merge = coalesceKey && lastCoalesce.current?.key === coalesceKey && now - lastCoalesce.current.at < 1200;
      if (!merge) pastRef.current = [...pastRef.current.slice(-79), prev];
      lastCoalesce.current = coalesceKey ? { key: coalesceKey, at: now } : null;
      futureRef.current = [];
      syncHist();
      docRef.current = next;
      setDoc(next);
      scheduleSave();
    },
    [scheduleSave],
  );

  const undo = useCallback(() => {
    const prev = pastRef.current.at(-1);
    if (!prev) return;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [docRef.current, ...futureRef.current].slice(0, 80);
    docRef.current = prev;
    lastCoalesce.current = null;
    setDoc(prev);
    syncHist();
    scheduleSave();
  }, [scheduleSave]);

  const redo = useCallback(() => {
    const next = futureRef.current[0];
    if (!next) return;
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current, docRef.current];
    docRef.current = next;
    lastCoalesce.current = null;
    setDoc(next);
    syncHist();
    scheduleSave();
  }, [scheduleSave]);

  const switchVariant = useCallback(
    (toB: boolean) => {
      if (toB === editingBRef.current || !docRef.current.experiment) return;
      const next = swapVariant(docRef.current);
      pastRef.current = pastRef.current.map(swapVariant);
      futureRef.current = futureRef.current.map(swapVariant);
      editingBRef.current = toB;
      setEditingB(toB);
      docRef.current = next;
      setDoc(next);
      setSelectedId(null);
    },
    [],
  );

  // ── section operations ──
  const patchSection = useCallback(
    (id: string, fn: (s: Section) => Section, coalesceKey?: string) =>
      update((d) => ({ ...d, sections: d.sections.map((s) => (s.id === id ? fn(s) : s)) }), coalesceKey),
    [update],
  );

  const addSection = (type: string, at: number) => {
    const s = createSection(type);
    if (!s) return;
    update((d) => {
      const sections = [...d.sections];
      sections.splice(at, 0, s);
      return { ...d, sections };
    });
    setAdding(null);
    setSelectedId(s.id);
    window.setTimeout(() => postToPreview({ type: "cms:highlight", id: s.id }), 1600);
  };

  const duplicate = useCallback(
    (id: string) => {
      const idx = docRef.current.sections.findIndex((s) => s.id === id);
      if (idx < 0) return;
      const src = docRef.current.sections[idx]!;
      if (getSectionDef(src.type)?.single) return flash("Only one of this section is allowed on a page.", "error");
      const copy: Section = { ...structuredClone(src), id: newId(), anchor: "" };
      update((d) => {
        const sections = [...d.sections];
        sections.splice(idx + 1, 0, copy);
        return { ...d, sections };
      });
      setSelectedId(copy.id);
    },
    [update, flash],
  );

  const remove = useCallback(
    (id: string) => {
      update((d) => ({ ...d, sections: d.sections.filter((s) => s.id !== id) }));
      setSelectedId((cur) => (cur === id ? null : cur));
      flash("Section removed. Press Ctrl+Z to undo.");
    },
    [update, flash],
  );

  const move = (id: string, delta: number) =>
    update((d) => {
      const i = d.sections.findIndex((s) => s.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= d.sections.length) return d;
      const sections = [...d.sections];
      [sections[i], sections[j]] = [sections[j]!, sections[i]!];
      return { ...d, sections };
    });

  const select = useCallback(
    (id: string | null, scroll = true) => {
      setSelectedId(id);
      setLeftTab("sections");
      postToPreview({ type: "cms:highlight", id, scroll });
    },
    [postToPreview],
  );

  // ── preview messages ──
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframeRef.current?.contentWindow) return;
      const data = e.data as { type?: string; id?: string };
      if (data?.type === "cms:select" && data.id) {
        setSelectedId(data.id);
        setLeftTab("sections");
      }
      if (data?.type === "cms:ready") {
        postToPreview({ type: "cms:highlight", id: selectedId, scroll: false });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [postToPreview, selectedId]);

  // ── keyboard ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const t = e.target as HTMLElement;
      const typing = t.closest("input, textarea, select, [contenteditable='true'], .note-editor");
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveNow();
        return;
      }
      if (typing) return;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (mod && e.key.toLowerCase() === "d" && selectedId) {
        e.preventDefault();
        duplicate(selectedId);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        remove(selectedId);
      } else if (e.key === "Escape") {
        setAdding(null);
        select(null, false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, saveNow, duplicate, remove, select, selectedId]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    const onBefore = (e: BeforeUnloadEvent) => {
      if (save === "dirty" || save === "saving" || save === "error") e.preventDefault();
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [save]);

  // ── actions ──
  const action = async (payload: Record<string, unknown>) => {
    await saveNow();
    return api<BuilderInitial & { url?: string }>(base, { method: "POST", body: JSON.stringify(payload) });
  };

  const afterState = (state: BuilderInitial) => {
    setMeta({
      ...state.page,
      publishedAt: (state.page.publishedAt as unknown as string) ?? null,
      updatedAt: state.page.updatedAt as unknown as string,
      scheduledAt: (state.page.scheduledAt as unknown as string) ?? null,
    });
    updatedAtRef.current = state.page.updatedAt as unknown as string;
    setPublished({ has: state.isPublished, changes: state.hasUnpublishedChanges });
  };

  const copyPreviewLink = async () => {
    try {
      const res = await action({ action: "previewLink" });
      const url = `${window.location.origin}${res.url}`;
      await navigator.clipboard.writeText(url).catch(() => undefined);
      flash("Preview link copied. It works for 7 days, no sign-in needed.");
    } catch (e) {
      flash(e instanceof Error ? e.message : "Could not create link.", "error");
    }
  };

  const iframeSrc = `/cms-preview/${encodeURIComponent(slug)}?embed=1&locale=${locale}${showingB ? "&variant=b" : ""}`;
  const width = DEVICE_WIDTH[device];

  return (
    <div className="flex h-dvh flex-col bg-neutral-100 text-neutral-900">
      {/* ── top bar ── */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-neutral-200 bg-white px-3">
        <Link href="/admin/cms?category=builder" className="inline-flex size-9 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100" aria-label="Back to pages">
          <ArrowLeft className="size-4.5" aria-hidden />
        </Link>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">{meta.title}</p>
          <p className="flex items-center gap-1.5 text-[11px] leading-tight text-neutral-500">
            <StatusDot published={published.has} changes={published.changes} />
            {published.has ? (published.changes ? "Live · unpublished changes" : "Live · up to date") : "Draft · not published"}
            {meta.scheduledAt ? <span className="text-amber-700">· publishes {fmtTime(meta.scheduledAt)}</span> : null}
          </p>
        </div>

        <div className="ml-4 hidden items-center gap-0.5 md:flex">
          <IconBtn label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
            <Undo2 className="size-4" aria-hidden />
          </IconBtn>
          <IconBtn label="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo}>
            <Redo2 className="size-4" aria-hidden />
          </IconBtn>
        </div>

        <div className="mx-auto flex items-center gap-2">
          <div className="flex rounded-lg bg-neutral-100 p-0.5" role="radiogroup" aria-label="Preview size">
            {([
              ["desktop", Monitor, "Desktop"],
              ["tablet", Tablet, "Tablet"],
              ["mobile", Smartphone, "Phone"],
            ] as const).map(([d, Icon, label]) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={device === d}
                title={label}
                aria-label={label}
                onClick={() => setDevice(d)}
                className={cn("inline-flex size-8 items-center justify-center rounded-md", device === d ? "bg-white shadow-sm" : "text-neutral-500 hover:text-neutral-900")}
              >
                <Icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
          <select
            aria-label="Language to edit and preview"
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
            className="h-9 rounded-lg border border-neutral-200 bg-white px-2 text-sm"
          >
            {LOCALES.map((l) => (
              <option key={l} value={l}>
                {LOCALE_LABELS[l].native}
              </option>
            ))}
          </select>
        </div>

        {showingB ? (
          <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-900">Editing version B</span>
        ) : null}
        <SaveBadge state={save} onRetry={() => void saveNow()} />
        {publicPath ? (
          <a href={publicPath} target="_blank" rel="noreferrer" className="hidden h-9 items-center gap-1.5 rounded-lg px-3 text-sm text-neutral-700 hover:bg-neutral-100 lg:inline-flex">
          <ExternalLink className="size-4" aria-hidden /> Live page
        </a>
        ) : null}
        <button type="button" onClick={copyPreviewLink} className="hidden h-9 items-center gap-1.5 rounded-lg px-3 text-sm text-neutral-700 hover:bg-neutral-100 lg:inline-flex">
          <Link2 className="size-4" aria-hidden /> Share preview
        </button>
        <button type="button" onClick={() => setDialog("schedule")} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 px-3 text-sm font-medium hover:bg-neutral-50">
          <CalendarClock className="size-4" aria-hidden /> <span className="hidden sm:inline">Schedule</span>
        </button>
        <button
          type="button"
          onClick={() => setDialog("publish")}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Publish
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* ── left panel ── */}
        <aside className="flex w-72 shrink-0 flex-col border-r border-neutral-200 bg-white">
          <nav className="grid grid-cols-6 border-b border-neutral-200 p-1" aria-label="Builder panels">
            {([
              ["sections", Rows3, "Sections"],
              ["page", Settings2, "Page"],
              ["test", FlaskConical, "A/B"],
              ["insights", BarChart3, "Insights"],
              ["history", History, "History"],
              ["checks", ListChecks, "Checks"],
            ] as const).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                aria-pressed={leftTab === id}
                className={cn("relative flex flex-col items-center gap-0.5 rounded-md py-1.5 text-[11px] font-medium", leftTab === id ? "bg-teal-50 text-teal-900" : "text-neutral-600 hover:bg-neutral-50")}
              >
                <Icon className="size-4" aria-hidden />
                {label}
                {id === "checks" && issues.length ? (
                  <span className={cn("absolute right-2 top-1 min-w-4 rounded-full px-1 text-[10px] leading-4 text-white", errors.length ? "bg-destructive" : "bg-amber-500")}>{issues.length}</span>
                ) : null}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {leftTab === "sections" ? (
              <>
              {isHomePage && !showingB && missingHome.length ? (
                <div className="m-3 rounded-lg border border-teal-200 bg-teal-50 p-3 text-[13px] text-teal-950">
                  <p className="font-medium">New sections are ready for this page</p>
                  <p className="mt-1 text-teal-900/80">
                    {missingHome.map((t) => getSectionDef(t)?.name ?? t).join(", ")}. They are added where they fit, with
                    starter content you can edit. Publish when you&rsquo;re happy.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      update((d) => addMissingHomeSections(d));
                      flash(`Added ${missingHome.length} section${missingHome.length === 1 ? "" : "s"}. Not published yet.`);
                    }}
                    className="mt-2 inline-flex h-8 items-center rounded-md bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Add them
                  </button>
                </div>
              ) : null}
              {photosReady && !showingB ? (
                <div className="m-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-[13px] text-sky-950">
                  <p className="font-medium">A new look with photos is ready</p>
                  <p className="mt-1 text-sky-900/80">
                    A moving clinic photo behind the hero, and photos in the slider. Your words, buttons and own pictures
                    stay. You can undo it, and nothing changes for visitors until you publish.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      update((d) => applyHomePhotos(d));
                      flash("New look added. Not published yet.");
                    }}
                    className="mt-2 inline-flex h-8 items-center rounded-md bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800"
                  >
                    Use the new look
                  </button>
                </div>
              ) : null}
              <SectionList
                doc={doc}
                locale={locale}
                selectedId={selectedId}
                onSelect={(id) => select(id)}
                onReorder={(sections) => update((d) => ({ ...d, sections }), "reorder")}
                onToggleHidden={(id) => patchSection(id, (s) => ({ ...s, hidden: !s.hidden }))}
                onDuplicate={duplicate}
                onRemove={remove}
                onMove={move}
                onAdd={(at) => setAdding({ at })}
              />
              </>
            ) : leftTab === "page" ? (
              <PagePanel
                doc={doc}
                meta={meta}
                onTheme={(theme) => update((d) => ({ ...d, theme: { ...d.theme, ...theme } }))}
                onSeo={(patch) =>
                  update((d) => ({ ...d, seo: { noindex: false, canonical: "", ...d.seo, ...patch } }), "page:seo")
                }
                onSettings={async (payload) => {
                  try {
                    afterState(await action({ action: "settings", ...payload }));
                    flash("Page settings saved.");
                  } catch (e) {
                    flash(e instanceof Error ? e.message : "Could not save.", "error");
                  }
                }}
                onCopyLink={copyPreviewLink}
              />
            ) : leftTab === "test" ? (
              <TestPanel
                doc={doc}
                editingB={showingB}
                onSwitch={switchVariant}
                onCreate={() =>
                  update((d) => ({
                    ...d,
                    experiment: {
                      enabled: false,
                      split: 50,
                      startedAt: null,
                      variantB: d.sections.map((x) => ({ ...structuredClone(x), id: newId(), sharedId: null })),
                    },
                  }))
                }
                onChange={(patch) =>
                  update((d) => (d.experiment ? { ...d, experiment: { ...d.experiment, ...patch } } : d), "experiment")
                }
                onEnd={(keep) => {
                  if (keep === "b") {
                    update((d) => ({ ...d, sections: showingB ? d.sections : (d.experiment?.variantB ?? d.sections), experiment: null }));
                  } else {
                    update((d) => ({ ...d, sections: showingB ? (d.experiment?.variantB ?? d.sections) : d.sections, experiment: null }));
                  }
                  if (editingBRef.current) {
                    pastRef.current = pastRef.current.map(swapVariant);
                    futureRef.current = futureRef.current.map(swapVariant);
                  }
                  editingBRef.current = false;
                  setEditingB(false);
                  flash(keep === "b" ? "Version B is now the page. Publish to make it live." : "Test ended. Publish to make it live.");
                }}
              />
            ) : leftTab === "insights" ? (
              <InsightsPanel base={base} doc={doc} editingB={showingB} />
            ) : leftTab === "history" ? (
              <HistoryPanel
                base={base}
                onSnapshot={async (note) => {
                  await action({ action: "snapshot", note });
                  flash("Version saved.");
                }}
                onRestore={async (revisionId) => {
                  try {
                    const state = await action({ action: "restore", revisionId });
                    afterState(state);
                    pastRef.current = [...pastRef.current, docRef.current];
                    syncHist();
                    editingBRef.current = false;
                    setEditingB(false);
                    docRef.current = state.draft;
                    setDoc(state.draft);
                    setSave("saved");
                    setPreviewKey((k) => k + 1);
                    flash("Version restored to the draft. Publish to make it live.");
                  } catch (e) {
                    flash(e instanceof Error ? e.message : "Could not restore.", "error");
                  }
                }}
              />
            ) : (
              <ChecksPanel issues={issues} doc={doc} onSelect={(id) => select(id)} />
            )}
          </div>
        </aside>

        {/* ── preview ── */}
        <main className="relative min-w-0 flex-1 overflow-auto bg-[radial-gradient(circle_at_1px_1px,#d4d4d4_1px,transparent_0)] [background-size:16px_16px]">
          <div className="flex min-h-full justify-center p-4">
            <div
              className={cn("relative overflow-hidden bg-white shadow-[0_20px_60px_-25px_rgb(0_0_0/0.35)] ring-1 ring-black/10 transition-[width] duration-300", device === "desktop" ? "w-full rounded-lg" : "rounded-[1.75rem]")}
              style={{ width: width ? `${width}px` : undefined, maxWidth: "100%" }}
            >
              <iframe
                key={previewKey}
                ref={iframeRef}
                title="Page preview"
                src={iframeSrc}
                className="block h-[calc(100dvh-5.5rem)] w-full"
              />
              {refreshing ? (
                <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-neutral-900/80 px-2.5 py-1 text-[11px] text-white">
                  <Loader2 className="size-3 animate-spin" aria-hidden /> Updating preview
                </span>
              ) : null}
            </div>
          </div>
          {adding ? (
            <AddGallery
              doc={doc}
              onClose={() => setAdding(null)}
              onPick={(type) => addSection(type, adding.at)}
              onPickShared={(b) => {
                const copy: Section = { ...structuredClone(b.section), id: newId(), anchor: "", sharedId: b.id };
                update((d) => {
                  const sections = [...d.sections];
                  sections.splice(adding.at, 0, copy);
                  return { ...d, sections };
                });
                setAdding(null);
                setSelectedId(copy.id);
              }}
            />
          ) : null}
        </main>

        {/* ── inspector ── */}
        <aside className="flex w-[22rem] shrink-0 flex-col border-l border-neutral-200 bg-white">
          {selected ? (
            <Inspector
              key={selected.id}
              section={selected}
              locale={locale}
              onChange={(fn, key) => patchSection(selected.id, fn, key)}
              onClose={() => select(null, false)}
              onDuplicate={() => duplicate(selected.id)}
              onRemove={() => remove(selected.id)}
            />
          ) : (
            <EmptyInspector onAdd={() => setAdding({ at: doc.sections.length })} />
          )}
        </aside>
      </div>

      {dialog === "publish" ? (
        <PublishDialog
          issues={issues}
          onClose={() => setDialog(null)}
          onSelectIssue={(id) => {
            setDialog(null);
            if (id) select(id);
          }}
          onPublish={async (note) => {
            try {
              afterState(await action({ action: "publish", note }));
              setDialog(null);
              flash("Published. Visitors now see this version.");
            } catch (e) {
              flash(e instanceof Error ? e.message : "Could not publish.", "error");
            }
          }}
        />
      ) : null}
      {dialog === "schedule" ? (
        <ScheduleDialog
          current={meta.scheduledAt}
          hasErrors={errors.length > 0}
          onClose={() => setDialog(null)}
          onSave={async (at) => {
            try {
              afterState(await action({ action: "schedule", at }));
              setDialog(null);
              flash(at ? `Scheduled for ${fmtTime(at)}.` : "Schedule cancelled.");
            } catch (e) {
              flash(e instanceof Error ? e.message : "Could not schedule.", "error");
            }
          }}
        />
      ) : null}

      {toast ? (
        <div role="status" className={cn("fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-sm text-white shadow-lg", toast.tone === "error" ? "bg-destructive" : "bg-neutral-900")}>
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}

// ── small pieces ────────────────────────────────────────────────────────

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled} className="inline-flex size-9 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 disabled:opacity-30">
      {children}
    </button>
  );
}

function StatusDot({ published, changes }: { published: boolean; changes: boolean }) {
  return <span aria-hidden className={cn("inline-block size-2 rounded-full", !published ? "bg-neutral-400" : changes ? "bg-amber-500" : "bg-success")} />;
}

function SaveBadge({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === "error" || state === "conflict")
    return (
      <button type="button" onClick={state === "conflict" ? () => window.location.reload() : onRetry} className="inline-flex items-center gap-1.5 rounded-full bg-destructive-soft px-2.5 py-1 text-xs font-medium text-destructive">
        <AlertTriangle className="size-3.5" aria-hidden />
        {state === "conflict" ? "Edited elsewhere · reload" : "Not saved · retry"}
      </button>
    );
  return (
    <span className="inline-flex items-center gap-1.5 px-2 text-xs text-neutral-500" aria-live="polite">
      {state === "saving" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : state === "dirty" ? <Clock className="size-3.5" aria-hidden /> : <Check className="size-3.5 text-success" aria-hidden />}
      {state === "saving" ? "Saving…" : state === "dirty" ? "Unsaved" : "Draft saved"}
    </span>
  );
}

function SectionRow({
  s,
  locale,
  index,
  count,
  selected,
  onSelect,
  onToggleHidden,
  onDuplicate,
  onRemove,
  onMove,
}: {
  s: Section;
  locale: Locale;
  index: number;
  count: number;
  selected: boolean;
  onSelect: () => void;
  onToggleHidden: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onMove: (d: number) => void;
}) {
  const controls = useDragControls();
  const def = getSectionDef(s.type);
  const sub = summary(s, locale);
  const scheduled = Boolean(s.visibility.startAt || s.visibility.endAt);
  return (
    <Reorder.Item value={s} dragListener={false} dragControls={controls} className="list-none" whileDrag={{ scale: 1.02, boxShadow: "0 12px 30px -12px rgb(0 0 0 / 0.3)" }}>
      <div className={cn("group flex items-center gap-1 rounded-xl border bg-white p-1.5 transition", selected ? "border-teal-600 ring-3 ring-teal-600/10" : "border-transparent hover:border-neutral-200 hover:bg-neutral-50")}>
        <span
          onPointerDown={(e) => controls.start(e)}
          className="cursor-grab touch-none rounded p-1 text-neutral-400 hover:text-neutral-700 active:cursor-grabbing"
          aria-hidden
        >
          <GripVertical className="size-4" />
        </span>
        <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-lg", s.hidden ? "bg-neutral-100 text-neutral-400" : "bg-teal-50 text-teal-700")}>
            <SectionGlyph def={def} className="size-4" />
          </span>
          <span className="min-w-0">
            <span className={cn("flex items-center gap-1 text-[13px] font-medium", s.hidden && "text-neutral-400 line-through")}>
              {def?.name ?? s.type}
              {scheduled ? <CalendarClock className="size-3 text-amber-600" aria-label="Scheduled" /> : null}
              {s.sharedId ? <Layers className="size-3 text-violet-600" aria-label="Shared block" /> : null}
              {s.visibility.device !== "all" ? (s.visibility.device === "mobile" ? <Smartphone className="size-3 text-neutral-400" aria-label="Phones only" /> : <Monitor className="size-3 text-neutral-400" aria-label="Desktop only" />) : null}
            </span>
            {sub ? <span className="block truncate text-[11px] text-neutral-500">{sub}</span> : null}
          </span>
        </button>
        <div className="hidden items-center group-focus-within:flex group-hover:flex">
          <button type="button" className="rounded p-1 text-neutral-500 hover:bg-neutral-200/60 disabled:opacity-30" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            <ChevronUp className="size-3.5" aria-hidden />
          </button>
          <button type="button" className="rounded p-1 text-neutral-500 hover:bg-neutral-200/60 disabled:opacity-30" aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(1)}>
            <ChevronDown className="size-3.5" aria-hidden />
          </button>
          <button type="button" className="rounded p-1 text-neutral-500 hover:bg-neutral-200/60" aria-label={s.hidden ? "Show section" : "Hide section"} onClick={onToggleHidden}>
            {s.hidden ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
          </button>
          <button type="button" className="rounded p-1 text-neutral-500 hover:bg-neutral-200/60" aria-label="Duplicate" onClick={onDuplicate}>
            <Copy className="size-3.5" aria-hidden />
          </button>
          <button type="button" className="rounded p-1 text-neutral-500 hover:bg-destructive-soft hover:text-destructive" aria-label="Delete" onClick={onRemove}>
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
    </Reorder.Item>
  );
}

function SectionList(props: {
  doc: PageDoc;
  locale: Locale;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onReorder: (sections: Section[]) => void;
  onToggleHidden: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, d: number) => void;
  onAdd: (at: number) => void;
}) {
  const { doc } = props;
  const selIndex = doc.sections.findIndex((s) => s.id === props.selectedId);
  return (
    <div className="flex flex-col gap-2 p-2">
      <button
        type="button"
        onClick={() => props.onAdd(selIndex >= 0 ? selIndex + 1 : doc.sections.length)}
        className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
      >
        <Plus className="size-4" aria-hidden /> Add section
      </button>
      {selIndex >= 0 ? <p className="px-1 text-[11px] text-neutral-500">New sections go below the selected one.</p> : null}
      <Reorder.Group axis="y" values={doc.sections} onReorder={props.onReorder} className="flex flex-col gap-1">
        {doc.sections.map((s, i) => (
          <SectionRow
            key={s.id}
            s={s}
            locale={props.locale}
            index={i}
            count={doc.sections.length}
            selected={s.id === props.selectedId}
            onSelect={() => props.onSelect(s.id)}
            onToggleHidden={() => props.onToggleHidden(s.id)}
            onDuplicate={() => props.onDuplicate(s.id)}
            onRemove={() => props.onRemove(s.id)}
            onMove={(d) => props.onMove(s.id, d)}
          />
        ))}
      </Reorder.Group>
      {doc.sections.length === 0 ? <p className="p-4 text-center text-sm text-neutral-500">No sections yet.</p> : null}
      <p className="mt-2 px-1 text-[11px] leading-relaxed text-neutral-500">
        Drag to reorder · Click a section in the preview to edit it · Ctrl+Z undo · Ctrl+D duplicate · Delete removes
      </p>
    </div>
  );
}

type SharedBlock = { id: string; name: string; type: string; updatedAt: string; section: Section };

function AddGallery({
  doc,
  onClose,
  onPick,
  onPickShared,
}: {
  doc: PageDoc;
  onClose: () => void;
  onPick: (type: string) => void;
  onPickShared: (b: SharedBlock) => void;
}) {
  const [q, setQ] = useState("");
  const [shared, setShared] = useState<SharedBlock[]>([]);
  const dialogRef = useDialogKeys(true, onClose);
  useEffect(() => {
    let alive = true;
    fetch("/api/v1/admin/cms/shared")
      .then((r) => (r.ok ? r.json() : { blocks: [] }))
      .then((j: { blocks: SharedBlock[] }) => alive && setShared(j.blocks))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const renderableShared = shared.filter(
    (b) => RENDERABLE_TYPES.includes(b.type as never) && (!q || b.name.toLowerCase().includes(q.toLowerCase())),
  );
  const renderable = new Set<string>(RENDERABLE_TYPES);
  const present = new Set(doc.sections.map((s) => s.type));
  const defs = SECTION_DEFS.filter((d) => renderable.has(d.type)).filter(
    (d) => !q || `${d.name} ${d.description}`.toLowerCase().includes(q.toLowerCase()),
  );
  const groups = [...new Set(defs.map((d) => d.group))];
  return (
    <div className="absolute inset-0 z-20 flex justify-center overflow-auto bg-neutral-900/30 p-6 backdrop-blur-[2px]" onClick={onClose}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Add a section" className="h-fit w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center gap-3">
          <h2 className="text-lg font-semibold">Add a section</h2>
          <div className="relative ml-auto w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400" aria-hidden />
            <input autoFocus className={cn(inputCls, "pl-8")} placeholder="Search sections…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 hover:bg-neutral-100">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {renderableShared.length ? (
          <section className="mb-5">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500">
              <Layers className="size-3.5" aria-hidden /> Shared blocks
            </h3>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {renderableShared.map((b) => {
                const def = getSectionDef(b.type);
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => onPickShared(b)}
                      className="group flex h-full w-full flex-col gap-1.5 rounded-xl border border-violet-200 bg-violet-50/40 p-3 text-left transition hover:-translate-y-0.5 hover:border-violet-500 hover:shadow-md"
                    >
                      <span className="flex items-center gap-2 text-violet-800">
                        <SectionGlyph def={def} className="size-4" />
                        <span className="text-[11px] font-medium uppercase tracking-wide">{def?.name ?? b.type}</span>
                      </span>
                      <span className="text-sm font-semibold">{b.name}</span>
                      <span className="text-xs text-neutral-500">Stays in sync with every page that uses it.</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        {groups.map((g) => (
          <section key={g} className="mb-5">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">{SECTION_GROUP_LABELS[g] ?? g}</h3>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {defs
                .filter((d) => d.group === g)
                .map((d) => {
                  const blocked = d.single && present.has(d.type);
                  return (
                    <li key={d.type}>
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => onPick(d.type)}
                        className="group flex h-full w-full items-start gap-3 rounded-xl border border-neutral-200 p-3 text-left transition hover:-translate-y-0.5 hover:border-teal-500 hover:shadow-md disabled:pointer-events-none disabled:opacity-40"
                      >
                        <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-50 to-sky-50 text-teal-700 transition group-hover:from-teal-100">
                          <SectionGlyph def={d} className="size-6" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="text-sm font-semibold">{d.name}</span>
                          <span className="text-xs leading-snug text-neutral-500">{blocked ? "Already on this page (only one allowed)." : d.description}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
        {defs.length === 0 ? <p className="py-8 text-center text-sm text-neutral-500">No section matches “{q}”.</p> : null}
      </div>
    </div>
  );
}

function EmptyInspector({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
        <MousePointerClick className="size-6" aria-hidden />
      </span>
      <p className="text-sm font-semibold">Select a section to edit it</p>
      <p className="text-xs leading-relaxed text-neutral-500">Click any part of the preview, or pick a section on the left. Changes save as a draft automatically.</p>
      <button type="button" onClick={onAdd} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium hover:bg-neutral-50">
        <Plus className="size-4" aria-hidden /> Add a section
      </button>
    </div>
  );
}

function Inspector({
  section,
  locale,
  onChange,
  onClose,
  onDuplicate,
  onRemove,
}: {
  section: Section;
  locale: Locale;
  onChange: (fn: (s: Section) => Section, coalesceKey?: string) => void;
  onClose: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const def = getSectionDef(section.type);
  const [tab, setTab] = useState<"content" | "design" | "visibility">("content");
  const [sharing, setSharing] = useState<null | { name: string; busy: boolean; error?: string }>(null);
  async function share() {
    if (!sharing) return;
    setSharing({ ...sharing, busy: true });
    const res = await fetch("/api/v1/admin/cms/shared", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: sharing.name, section }),
    }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res?.ok || !j?.id) return setSharing({ ...sharing, busy: false, error: j?.message ?? "Could not save the block." });
    onChange((s) => ({ ...s, sharedId: j.id! }));
    setSharing(null);
  }
  const d = section.design;
  const v = section.visibility;
  const setDesign = (patch: Partial<Section["design"]>) => onChange((s) => ({ ...s, design: { ...s.design, ...patch } }));
  const setVis = (patch: Partial<Section["visibility"]>) => onChange((s) => ({ ...s, visibility: { ...s.visibility, ...patch } }));
  const toLocalInput = (iso: string | null) => {
    if (!iso) return "";
    const dt = new Date(iso);
    return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };
  return (
    <>
      <div className="flex items-center gap-2 border-b border-neutral-200 p-3">
        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <SectionGlyph def={def} className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{def?.name ?? section.type}</p>
          <p className="truncate text-[11px] text-neutral-500">{def?.description}</p>
        </div>
        {!section.sharedId ? (
          <IconBtn label="Save as shared block" onClick={() => setSharing(sharing ? null : { name: def?.name ?? "", busy: false })}>
            <Layers className="size-4" aria-hidden />
          </IconBtn>
        ) : null}
        <IconBtn label="Duplicate" onClick={onDuplicate}>
          <Copy className="size-4" aria-hidden />
        </IconBtn>
        <IconBtn label="Delete" onClick={onRemove}>
          <Trash2 className="size-4" aria-hidden />
        </IconBtn>
        <IconBtn label="Close" onClick={onClose}>
          <X className="size-4" aria-hidden />
        </IconBtn>
      </div>
      {section.sharedId ? (
        <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg bg-violet-50 px-3 py-2 text-[12px] text-violet-900">
          <Layers className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <p className="flex-1">
            <strong>Shared block.</strong> When you publish this page, these edits also go live on every page that uses it.
          </p>
          <button type="button" className="shrink-0 font-medium underline underline-offset-2" onClick={() => onChange((s) => ({ ...s, sharedId: null }))}>
            Unlink
          </button>
        </div>
      ) : null}
      {sharing ? (
        <form
          className="mx-3 mt-3 flex flex-col gap-2 rounded-lg border border-violet-200 bg-violet-50/50 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void share();
          }}
        >
          <FieldLabel htmlFor="share-name">Shared block name</FieldLabel>
          <input id="share-name" autoFocus className={inputCls} value={sharing.name} maxLength={80} onChange={(e) => setSharing({ ...sharing, name: e.target.value })} />
          <p className="text-[11px] text-neutral-600">Reuse it from “Add a section” on any page. Editing it anywhere and publishing updates it everywhere.</p>
          {sharing.error ? <p className="text-xs text-destructive">{sharing.error}</p> : null}
          <div className="flex gap-2">
            <button type="submit" disabled={sharing.busy} className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50">
              {sharing.busy ? "Saving…" : "Save block"}
            </button>
            <button type="button" className="rounded-lg px-3 py-1.5 text-xs" onClick={() => setSharing(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      <div className="px-3 pt-3">
        <Segmented
          label="Inspector tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: "content", label: "Content" },
            { value: "design", label: "Design" },
            { value: "visibility", label: "Visibility" },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {tab === "content" ? (
          <div className="flex flex-col gap-4">
            {locale !== "en" ? (
              <p className="rounded-lg bg-sky-50 px-3 py-2 text-[12px] text-sky-900">
                Editing <strong>{LOCALE_LABELS[locale].english}</strong>. Empty fields show the English text.
              </p>
            ) : null}
            {(def?.fields ?? [])
              .filter((f) => fieldVisible(section.type, f.key, section.props))
              .map((f) => (
                <FieldEditor
                  key={f.key}
                  def={f}
                  value={section.props[f.key]}
                  ctx={{ locale }}
                  onChange={(val) =>
                    onChange((s) => ({ ...s, props: { ...s.props, [f.key]: val as never } }), `${section.id}:${f.key}:${locale}`)
                  }
                />
              ))}
            {def?.fields.length === 0 ? <p className="text-sm text-neutral-500">This section has no content settings.</p> : null}
          </div>
        ) : tab === "design" ? (
          <div className="flex flex-col gap-5">
            <div>
              <FieldLabel>Background</FieldLabel>
              <div className="grid grid-cols-4 gap-2">
                {BACKGROUNDS.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    title={b.label}
                    aria-label={b.label}
                    aria-pressed={d.background === b.value}
                    onClick={() => setDesign({ background: b.value })}
                    className={cn("flex flex-col items-center gap-1 rounded-lg p-1 text-[10px] text-neutral-600", d.background === b.value && "bg-teal-50 text-teal-900")}
                  >
                    <span className={cn("h-8 w-full rounded-md ring-1", d.background === b.value ? "ring-2 ring-teal-600" : "ring-black/10")} style={{ background: b.swatch }} />
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <FieldLabel>Spacing</FieldLabel>
              <Segmented label="Spacing" value={d.spacing} onChange={(x) => setDesign({ spacing: x })} options={[{ value: "compact", label: "Compact" }, { value: "normal", label: "Normal" }, { value: "spacious", label: "Airy" }]} />
            </div>
            <div>
              <FieldLabel>Width</FieldLabel>
              <Segmented label="Width" value={d.width} onChange={(x) => setDesign({ width: x })} options={[{ value: "narrow", label: "Narrow" }, { value: "normal", label: "Normal" }, { value: "wide", label: "Wide" }]} />
            </div>
            <div>
              <FieldLabel>Alignment</FieldLabel>
              <Segmented label="Alignment" value={d.align} onChange={(x) => setDesign({ align: x })} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }]} />
            </div>
            <div>
              <FieldLabel>Entrance animation</FieldLabel>
              <Segmented
                label="Animation"
                value={d.animation}
                onChange={(x) => setDesign({ animation: x })}
                options={[
                  { value: "none", label: "None" },
                  { value: "fade", label: "Fade", title: "Fades up as it scrolls into view" },
                  { value: "stagger", label: "Stagger", title: "Cards rise one after another" },
                  { value: "parallax", label: "Depth", title: "Artwork drifts slower than the page" },
                ]}
              />
              <p className="mt-1.5 text-[11px] text-neutral-500">Animations are skipped for visitors who ask their device for reduced motion.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div>
              <FieldLabel>Show on</FieldLabel>
              <Segmented label="Device" value={v.device} onChange={(x) => setVis({ device: x })} options={[{ value: "all", label: "All" }, { value: "desktop", label: "Desktop" }, { value: "mobile", label: "Phones" }]} />
            </div>
            <div>
              <FieldLabel>Show to</FieldLabel>
              <Segmented label="Audience" value={v.audience} onChange={(x) => setVis({ audience: x })} options={[{ value: "all", label: "Everyone" }, { value: "guests", label: "Guests" }, { value: "signedIn", label: "Signed in" }]} />
            </div>
            <div className="grid grid-cols-1 gap-3">
              <div>
                <FieldLabel htmlFor="vis-start">Show from</FieldLabel>
                <input id="vis-start" type="datetime-local" className={inputCls} value={toLocalInput(v.startAt)} onChange={(e) => setVis({ startAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
              </div>
              <div>
                <FieldLabel htmlFor="vis-end">Hide after</FieldLabel>
                <input id="vis-end" type="datetime-local" className={inputCls} value={toLocalInput(v.endAt)} onChange={(e) => setVis({ endAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
              </div>
              <p className="text-[11px] text-neutral-500">Good for offers and health camps: the section appears and disappears on its own.</p>
            </div>
            <div>
              <FieldLabel htmlFor="sec-anchor" hint="#link target">
                Anchor
              </FieldLabel>
              <input
                id="sec-anchor"
                className={inputCls}
                value={section.anchor}
                placeholder="e.g. plans"
                maxLength={40}
                onChange={(e) => onChange((s) => ({ ...s, anchor: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }), `${section.id}:anchor`)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="sec-note">Admin note</FieldLabel>
              <input id="sec-note" className={inputCls} value={section.note} placeholder="Only shown in the builder" maxLength={80} onChange={(e) => onChange((s) => ({ ...s, note: e.target.value }), `${section.id}:note`)} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function PagePanel({
  doc,
  meta,
  onTheme,
  onSeo,
  onSettings,
  onCopyLink,
}: {
  doc: PageDoc;
  meta: BuilderInitial["page"];
  onTheme: (t: Partial<PageDoc["theme"]>) => void;
  onSeo: (s: Partial<NonNullable<PageDoc["seo"]>>) => void;
  onSettings: (p: Record<string, unknown>) => Promise<void>;
  onCopyLink: () => void;
}) {
  const seo = doc.seo ?? { noindex: false, canonical: "" };
  const [title, setTitle] = useState(meta.title);
  const [seoTitle, setSeoTitle] = useState(meta.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(meta.seoDescription ?? "");
  const [ogImageUrl, setOg] = useState(meta.ogImageUrl ?? "");
  const [busy, setBusy] = useState(false);
  const path = meta.category === "home" || meta.slug === "frontpage" ? "/" : `/pages/${meta.slug}`;
  return (
    <div className="flex flex-col gap-5 p-3">
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Look and feel</h3>
        <div>
          <FieldLabel>Page background</FieldLabel>
          <Segmented label="Canvas" value={doc.theme.canvas} onChange={(x) => onTheme({ canvas: x })} options={[{ value: "calm", label: "Calm mint" }, { value: "white", label: "White" }, { value: "warm", label: "Warm" }]} />
        </div>
        <div>
          <FieldLabel>Accent colour</FieldLabel>
          <div className="flex gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a.value}
                type="button"
                title={a.label}
                aria-label={a.label}
                aria-pressed={doc.theme.accent === a.value}
                onClick={() => onTheme({ accent: a.value })}
                className={cn("size-9 rounded-full ring-offset-2", doc.theme.accent === a.value && "ring-2 ring-neutral-900")}
                style={{ background: a.swatch }}
              />
            ))}
          </div>
        </div>
        <div>
          <FieldLabel>Corners</FieldLabel>
          <Segmented label="Corners" value={doc.theme.radius} onChange={(x) => onTheme({ radius: x })} options={[{ value: "sharp", label: "Crisp" }, { value: "soft", label: "Soft" }, { value: "round", label: "Round" }]} />
        </div>
      </section>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onSettings({ title, seoTitle: seoTitle || null, seoDescription: seoDescription || null, ogImageUrl: ogImageUrl || null });
          setBusy(false);
        }}
      >
        <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Page and search engines</h3>
        <div>
          <FieldLabel htmlFor="pg-title">Page name</FieldLabel>
          <input id="pg-title" className={inputCls} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="pg-seo-title" hint={`${seoTitle.length}/70`}>
            Search title
          </FieldLabel>
          <input id="pg-seo-title" className={inputCls} value={seoTitle} maxLength={70} onChange={(e) => setSeoTitle(e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="pg-seo-desc" hint={`${seoDescription.length}/170`}>
            Search description
          </FieldLabel>
          <textarea id="pg-seo-desc" rows={3} className={inputCls} value={seoDescription} maxLength={170} onChange={(e) => setSeoDescription(e.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="pg-og">Share image URL</FieldLabel>
          <input id="pg-og" className={inputCls} value={ogImageUrl} placeholder="/api/v1/cms/images/… or https://…" onChange={(e) => setOg(e.target.value)} />
        </div>
        <div className="rounded-xl border border-neutral-200 p-3">
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-500">Google preview</p>
          <p className="truncate text-[13px] text-emerald-800">{typeof window !== "undefined" ? window.location.host : ""}{path}</p>
          <p className="truncate text-[17px] leading-snug text-[#1a0dab]">{seoTitle || title}</p>
          <p className="line-clamp-2 text-[13px] text-neutral-600">{seoDescription || "Add a description so search results show a helpful summary."}</p>
        </div>
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-[#e7ffdb] p-2">
          <p className="mb-1.5 px-1 text-[11px] font-medium uppercase tracking-wide text-emerald-900/70">WhatsApp / social preview</p>
          <div className="overflow-hidden rounded-lg bg-white shadow-sm">
            {ogImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ogImageUrl} alt="" className="aspect-[1.91/1] w-full object-cover" />
            ) : (
              <div className="flex aspect-[1.91/1] items-center justify-center bg-gradient-to-br from-teal-50 to-sky-50 text-[11px] text-teal-800">
                Add a share image (1200×630) for a richer card
              </div>
            )}
            <div className="border-l-4 border-emerald-500 px-2.5 py-2">
              <p className="truncate text-[13px] font-semibold text-neutral-900">{seoTitle || title}</p>
              <p className="line-clamp-2 text-[12px] text-neutral-600">{seoDescription || "No description yet."}</p>
              <p className="mt-0.5 truncate text-[11px] text-neutral-400">{typeof window !== "undefined" ? window.location.host : ""}</p>
            </div>
          </div>
        </div>
        <button type="submit" disabled={busy} className="rounded-lg bg-neutral-900 py-2 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50">
          {busy ? "Saving…" : "Save page settings"}
        </button>
      </form>
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Indexing (goes live when you publish)</h3>
        <Toggle id="seo-noindex" checked={seo.noindex} onChange={(v) => onSeo({ noindex: v })} label="Hide this page from search engines" />
        {seo.noindex ? <p className="-mt-1 text-[11px] text-amber-700">Good for campaign pages you only share by link.</p> : null}
        <div>
          <FieldLabel htmlFor="seo-canonical" hint="optional">
            Canonical address
          </FieldLabel>
          <input
            id="seo-canonical"
            className={inputCls}
            value={seo.canonical}
            placeholder={path}
            maxLength={300}
            onChange={(e) => onSeo({ canonical: e.target.value.trim() })}
          />
          <p className="mt-1 text-[11px] text-neutral-500">Point to the main version when two pages say the same thing.</p>
        </div>
      </section>
      <button type="button" onClick={onCopyLink} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 py-2 text-sm font-medium hover:bg-neutral-50">
        <Link2 className="size-4" aria-hidden /> Copy 7-day preview link
      </button>
    </div>
  );
}

function TestPanel({
  doc,
  editingB,
  onSwitch,
  onCreate,
  onChange,
  onEnd,
}: {
  doc: PageDoc;
  editingB: boolean;
  onSwitch: (toB: boolean) => void;
  onCreate: () => void;
  onChange: (patch: Partial<NonNullable<PageDoc["experiment"]>>) => void;
  onEnd: (keep: "a" | "b") => void;
}) {
  const exp = doc.experiment;
  if (!exp) {
    return (
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
            <FlaskConical className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-sm font-semibold">Test two versions of this page</p>
            <p className="text-xs leading-relaxed text-neutral-600">
              Make a copy of the page as version B, change what you want to test (a headline, a button, the order of sections),
              and split visitors between both. Compare clicks and enquiries under Insights.
            </p>
          </div>
        </div>
        <button type="button" onClick={onCreate} className="rounded-lg bg-violet-700 py-2 text-sm font-semibold text-white hover:bg-violet-800">
          Create version B
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5 p-3">
      <div>
        <FieldLabel>You are editing</FieldLabel>
        <Segmented
          label="Version"
          value={editingB ? "b" : "a"}
          onChange={(v) => onSwitch(v === "b")}
          options={[
            { value: "a", label: "Version A" },
            { value: "b", label: "Version B" },
          ]}
        />
        <p className="mt-1.5 text-[11px] text-neutral-500">Sections, preview and checks follow the version you pick. Theme and settings are shared.</p>
      </div>
      <div className="rounded-xl border border-neutral-200 p-3">
        <Toggle
          id="exp-enabled"
          checked={exp.enabled}
          onChange={(v) => onChange({ enabled: v, startedAt: v && !exp.startedAt ? new Date().toISOString() : exp.startedAt })}
          label="Run the test for visitors"
        />
        <div className="mt-3">
          <FieldLabel htmlFor="exp-split" hint={`${exp.split}% see B`}>
            Visitors shown version B
          </FieldLabel>
          <input
            id="exp-split"
            type="range"
            min={10}
            max={90}
            step={5}
            value={exp.split}
            onChange={(e) => onChange({ split: Number(e.target.value) })}
            className="w-full accent-violet-700"
          />
          <div className="flex justify-between text-[11px] text-neutral-500">
            <span>A {100 - exp.split}%</span>
            <span>B {exp.split}%</span>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-neutral-500">
          {exp.enabled ? "Goes live when you publish. " : "Switch on, then publish to start. "}
          Each visitor keeps the same version for 30 days.
          {exp.startedAt ? ` Started ${fmtTime(exp.startedAt)}.` : ""}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <FieldLabel>Finish the test</FieldLabel>
        <button type="button" onClick={() => onEnd("b")} className="rounded-lg border border-violet-200 bg-violet-50 py-2 text-sm font-medium text-violet-900 hover:bg-violet-100">
          Make version B the page
        </button>
        <button type="button" onClick={() => onEnd("a")} className="rounded-lg border border-neutral-200 py-2 text-sm font-medium hover:bg-neutral-50">
          Keep version A, remove B
        </button>
      </div>
    </div>
  );
}

type Insights = {
  days: number;
  variants: Array<{ variant: "a" | "b"; pageViews: number; clicks: number; leads: number }>;
  sections: Array<{ sectionId: string; variant: "a" | "b"; views: number; clicks: number }>;
  daily: Array<{ day: string; a: number; b: number }>;
};

const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(n / d < 0.1 ? 1 : 0)}%` : "–");

function InsightsPanel({ base, doc, editingB }: { base: string; doc: PageDoc; editingB: boolean }) {
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const [data, setData] = useState<Insights | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch(`${base}/insights?days=${days}`)
      .then((r) => (r.ok ? (r.json() as Promise<Insights>) : Promise.reject(new Error("load"))))
      .then((j) => {
        if (!alive) return;
        setData(j);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [base, days]);

  const variant = editingB ? "b" : "a";
  const totals = data?.variants.reduce((a, v) => ({ views: a.views + v.pageViews, clicks: a.clicks + v.clicks, leads: a.leads + v.leads }), { views: 0, clicks: 0, leads: 0 });
  const mine = data?.variants.find((v) => v.variant === variant);
  const byId = new Map((data?.sections ?? []).filter((r) => r.variant === variant).map((r) => [r.sectionId, r]));
  const maxDaily = Math.max(1, ...(data?.daily ?? []).map((d) => d.a + d.b));
  const [a, b] = data ? data.variants : [];
  const testing = Boolean(doc.experiment && (b?.pageViews ?? 0) > 0);

  return (
    <div className="flex flex-col gap-4 p-3">
      <Segmented
        label="Period"
        value={days}
        onChange={setDays}
        options={[
          { value: "7", label: "7 days" },
          { value: "30", label: "30 days" },
          { value: "90", label: "90 days" },
        ]}
      />
      {failed ? <p className="text-sm text-destructive">Could not load insights.</p> : null}
      {!data && !failed ? <Loader2 className="mx-auto size-5 animate-spin text-neutral-400" aria-hidden /> : null}
      {data && totals ? (
        <>
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Visits", totals.views],
              ["Clicks", totals.clicks],
              ["Enquiries", totals.leads],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-neutral-200 p-2.5">
                <p className="text-[11px] text-neutral-500">{label}</p>
                <p className="text-lg font-semibold tabular-nums text-neutral-900">{Number(value).toLocaleString("en-IN")}</p>
              </div>
            ))}
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-neutral-500">Visits per day</p>
            <div className="flex h-14 items-end gap-px" role="img" aria-label={`Visits per day over the last ${data.days} days`}>
              {data.daily.map((d) => (
                <span
                  key={d.day}
                  title={`${formatDateKey(d.day)}: ${d.a + d.b} visits`}
                  className="min-h-px flex-1 rounded-t-[2px] bg-teal-600/80 hover:bg-teal-800"
                  style={{ height: `${((d.a + d.b) / maxDaily) * 100}%` }}
                />
              ))}
            </div>
          </div>
          {testing && a && b ? (
            <div className="rounded-xl border border-violet-200 p-3">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-violet-900">A/B result</p>
              <table className="w-full text-left text-xs">
                <thead className="text-neutral-500">
                  <tr>
                    <th className="pb-1 font-medium" />
                    <th className="pb-1 text-right font-medium">A</th>
                    <th className="pb-1 text-right font-medium">B</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums text-neutral-800">
                  <tr>
                    <td className="py-0.5">Visits</td>
                    <td className="text-right">{a.pageViews}</td>
                    <td className="text-right">{b.pageViews}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Clicks per visit</td>
                    <td className="text-right">{a.pageViews ? (a.clicks / a.pageViews).toFixed(2) : "–"}</td>
                    <td className="text-right">{b.pageViews ? (b.clicks / b.pageViews).toFixed(2) : "–"}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Enquiry rate</td>
                    <td className="text-right">{pct(a.leads, a.pageViews)}</td>
                    <td className="text-right">{pct(b.leads, b.pageViews)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-neutral-600">
                {a.pageViews < 100 || b.pageViews < 100
                  ? "Too early to call: wait for at least 100 visits on each version."
                  : (() => {
                      const ra = (a.leads + a.clicks / 10) / a.pageViews;
                      const rb = (b.leads + b.clicks / 10) / b.pageViews;
                      const lift = ra > 0 ? ((rb - ra) / ra) * 100 : 0;
                      return Math.abs(lift) < 5
                        ? "No clear winner yet; the versions perform about the same."
                        : `Version ${lift > 0 ? "B" : "A"} is ahead by about ${Math.abs(Math.round(lift))}%.`;
                    })()}
              </p>
            </div>
          ) : null}
          <div>
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-neutral-500">
              Sections{doc.experiment ? ` (version ${variant.toUpperCase()})` : ""}: seen by · click rate
            </p>
            <ul className="flex flex-col gap-2">
              {doc.sections.map((s) => {
                const r = byId.get(s.id);
                const views = r?.views ?? 0;
                const reach = mine?.pageViews ? Math.min(1, views / mine.pageViews) : 0;
                return (
                  <li key={s.id} className="text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium text-neutral-800">{getSectionDef(s.type)?.name ?? s.type}</span>
                      <span className="shrink-0 tabular-nums text-neutral-600">
                        {pct(views, mine?.pageViews ?? 0)} · {pct(r?.clicks ?? 0, views)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-100" title={`${views} of ${mine?.pageViews ?? 0} visits reached this section; ${r?.clicks ?? 0} clicks`}>
                      <div className="h-full rounded-full bg-teal-600" style={{ width: `${reach * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
            {totals.views === 0 ? (
              <p className="mt-3 text-[11px] text-neutral-500">No visits yet. Numbers appear after the page is published and visited. Counts are anonymous.</p>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

type Revision = { id: string; kind: string; note: string | null; createdAt: string; by: string; sections: number };

function HistoryPanel({ base, onSnapshot, onRestore }: { base: string; onSnapshot: (note: string) => Promise<void>; onRestore: (id: string) => Promise<void> }) {
  const [rows, setRows] = useState<Revision[] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const load = useCallback(async () => {
    try {
      const json = await api<{ revisions: Revision[] }>(`${base}/revisions`);
      setRows(json.revisions);
    } catch {
      setRows([]);
    }
  }, [base]);
  useEffect(() => {
    let alive = true;
    api<{ revisions: Revision[] }>(`${base}/revisions`)
      .then((json) => alive && setRows(json.revisions))
      .catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, [base]);
  const KIND: Record<string, string> = { publish: "Published", manual: "Saved version", restore: "Before restore", autosave: "Autosave" };
  return (
    <div className="flex flex-col gap-3 p-3">
      {confirmDialog}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onSnapshot(note);
          setNote("");
          await load();
          setBusy(false);
        }}
      >
        <input className={inputCls} placeholder="Name this version (optional)" value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" disabled={busy} className="shrink-0 rounded-lg bg-neutral-900 px-3 text-sm font-medium text-white disabled:opacity-50">
          Save
        </button>
      </form>
      {rows === null ? <Loader2 className="mx-auto my-6 size-5 animate-spin text-neutral-400" aria-hidden /> : null}
      {rows?.length === 0 ? <p className="py-6 text-center text-sm text-neutral-500">No versions yet. Each publish is kept here.</p> : null}
      <ol className="relative flex flex-col gap-1 border-l border-neutral-200 pl-3">
        {rows?.map((r) => (
          <li key={r.id} className="group relative rounded-lg p-2 hover:bg-neutral-50">
            <span className={cn("absolute -left-[17px] top-3.5 size-2 rounded-full ring-2 ring-white", r.kind === "publish" ? "bg-success" : "bg-neutral-400")} />
            <p className="text-[13px] font-medium">{r.note || KIND[r.kind] || r.kind}</p>
            <p className="text-[11px] text-neutral-500">
              {fmtTime(r.createdAt)} · {r.by} · {r.sections} sections
            </p>
            <button
              type="button"
              className="mt-1 text-xs font-medium text-teal-800 underline-offset-2 hover:underline"
              onClick={async () => {
                const ok = await confirm({
                  title: "Restore this version?",
                  description: "It replaces the current draft. The current draft stays in history.",
                  confirmLabel: "Restore to draft",
                });
                if (!ok) return;
                await onRestore(r.id);
                await load();
              }}
            >
              Restore to draft
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ChecksPanel({ issues, doc, onSelect }: { issues: DocIssue[]; doc: PageDoc; onSelect: (id: string) => void }) {
  if (!issues.length)
    return (
      <div className="flex flex-col items-center gap-2 p-8 text-center">
        <CheckCircle2 className="size-8 text-success" aria-hidden />
        <p className="text-sm font-semibold">All checks pass</p>
        <p className="text-xs text-neutral-500">Headings, alt text, schedules and links look good.</p>
      </div>
    );
  return (
    <ul className="flex flex-col gap-1.5 p-3">
      {issues.map((i, k) => {
        const s = doc.sections.find((x) => x.id === i.sectionId);
        return (
          <li key={k}>
            <button type="button" disabled={!i.sectionId} onClick={() => i.sectionId && onSelect(i.sectionId)} className="flex w-full items-start gap-2 rounded-lg p-2 text-left hover:bg-neutral-50 disabled:pointer-events-none">
              <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", i.level === "error" ? "text-destructive" : "text-amber-500")} aria-hidden />
              <span>
                <span className="block text-[13px]">{i.message}</span>
                {s ? <span className="text-[11px] text-neutral-500">{getSectionDef(s.type)?.name}</span> : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useDialogKeys(true, onClose);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-neutral-900/40 p-4" onClick={onClose}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 hover:bg-neutral-100">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PublishDialog({ issues, onClose, onPublish, onSelectIssue }: { issues: DocIssue[]; onClose: () => void; onPublish: (note: string) => Promise<void>; onSelectIssue: (id: string | null) => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level !== "error");
  return (
    <Modal title="Publish this page" onClose={onClose}>
      {errors.length ? (
        <div className="mb-3 rounded-xl bg-destructive-soft p-3 text-sm text-destructive">
          <p className="mb-1 font-semibold">Fix these first</p>
          <ul className="list-disc pl-5">
            {errors.map((e, i) => (
              <li key={i}>
                <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => onSelectIssue(e.sectionId ?? null)}>
                  {e.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {warnings.length ? (
        <div className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <p className="mb-1 font-semibold">Worth a look ({warnings.length})</p>
          <ul className="list-disc pl-5">
            {warnings.slice(0, 5).map((e, i) => (
              <li key={i}>{e.message}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <label className="mb-1 block text-[13px] font-medium" htmlFor="pub-note">
        What changed? (optional)
      </label>
      <input id="pub-note" className={inputCls} value={note} maxLength={140} placeholder="e.g. New monsoon health camp banner" onChange={(e) => setNote(e.target.value)} />
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm hover:bg-neutral-100">
          Cancel
        </button>
        <button
          type="button"
          disabled={busy || errors.length > 0}
          onClick={async () => {
            setBusy(true);
            await onPublish(note);
            setBusy(false);
          }}
          className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
        >
          {busy ? "Publishing…" : "Publish now"}
        </button>
      </div>
    </Modal>
  );
}

function ScheduleDialog({ current, hasErrors, onClose, onSave }: { current: string | null; hasErrors: boolean; onClose: () => void; onSave: (at: string | null) => Promise<void> }) {
  const [when, setWhen] = useState(() => {
    const d = current ? new Date(current) : new Date(Date.now() + 24 * 3600_000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Schedule publishing" onClose={onClose}>
      <p className="mb-3 text-sm text-neutral-600">The draft as it is now goes live at the time you pick. Later edits need publishing again.</p>
      <label className="mb-1 block text-[13px] font-medium" htmlFor="sched-at">
        Go live at
      </label>
      <input id="sched-at" type="datetime-local" className={inputCls} value={when} onChange={(e) => setWhen(e.target.value)} />
      {hasErrors ? <p className="mt-2 text-xs text-destructive">Fix the page checks marked in red before scheduling.</p> : null}
      <div className="mt-4 flex items-center justify-between gap-2">
        {current ? (
          <button type="button" onClick={() => void onSave(null)} className="text-sm text-destructive hover:underline">
            Cancel schedule
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm hover:bg-neutral-100">
            Close
          </button>
          <button
            type="button"
            disabled={busy || hasErrors || !when}
            onClick={async () => {
              setBusy(true);
              await onSave(new Date(when).toISOString());
              setBusy(false);
            }}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
          >
            {busy ? "Saving…" : "Schedule"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
