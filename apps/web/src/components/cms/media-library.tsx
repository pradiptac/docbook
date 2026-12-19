"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Folder, Loader2, Search, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/ui/confirm-dialog";

export type MediaItem = {
  id: string;
  url: string;
  fileName: string;
  width: number;
  height: number;
  sizeBytes: number;
  alt: string;
  folder: string;
  createdAt: string;
};

type Usage = { pages: Array<{ slug: string; title: string }>; shared: string[] };

const input =
  "w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-teal-600 focus:ring-3 focus:ring-teal-600/15";

function kb(n: number) {
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}

/**
 * Media library: browse CMS images by folder, search, fix alt text, move
 * between folders, see where an image is used and delete unused ones.
 * With `onPick` it doubles as an image chooser.
 */
export function MediaLibrary({ onPick, className }: { onPick?: (m: MediaItem) => void; className?: string }) {
  const [folder, setFolder] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<Array<{ name: string; count: number }>>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const load = useCallback(
    async (more: string | null) => {
      setLoading(true);
      const sp = new URLSearchParams();
      if (folder) sp.set("folder", folder);
      if (query) sp.set("q", query);
      if (more) sp.set("cursor", more);
      try {
        const res = await fetch(`/api/v1/admin/cms/media?${sp}`);
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as { message?: string } | null;
          setMsg(err?.message ?? "Could not load images.");
          return;
        }
        const json = (await res.json()) as { items: MediaItem[]; nextCursor: string | null; folders: typeof folders };
        setItems((prev) => (more ? [...prev, ...json.items] : json.items));
        setCursor(json.nextCursor);
        setFolders(json.folders);
      } catch {
        setMsg("Could not load images.");
      } finally {
        setLoading(false);
      }
    },
    [folder, query],
  );

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      if (alive) void load(null);
    }, 0);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  async function select(m: MediaItem) {
    setSelected(m);
    setUsage(null);
    setMsg(null);
    const res = await fetch(`/api/v1/admin/cms/media/${m.id}`).catch(() => null);
    if (res?.ok) setUsage(((await res.json()) as { usage: Usage }).usage);
  }

  async function save(patch: { alt?: string; folder?: string }) {
    if (!selected) return;
    const res = await fetch(`/api/v1/admin/cms/media/${selected.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (res?.ok) {
      const { media } = (await res.json()) as { media: MediaItem };
      setSelected(media);
      setItems((list) => list.map((x) => (x.id === media.id ? media : x)));
      setMsg("Saved.");
      if (patch.folder !== undefined) void load(null);
    } else setMsg("Could not save.");
  }

  async function remove() {
    if (!selected) return;
    const ok = await confirm({
      title: "Delete this image?",
      description: "It will be removed from the library for good.",
      confirmLabel: "Delete image",
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/v1/admin/cms/media/${selected.id}`, { method: "DELETE" }).catch(() => null);
    if (!res) {
      setMsg("Could not delete.");
      return;
    }
    if (res.ok) {
      setItems((list) => list.filter((x) => x.id !== selected.id));
      setSelected(null);
      setMsg("Deleted.");
    } else {
      const j = (await res.json().catch(() => ({}))) as { message?: string };
      setMsg(j.message ?? "Could not delete.");
    }
  }

  const inUse = usage ? usage.pages.length + usage.shared.length : 0;

  return (
    <div className={cn("grid min-h-0 gap-4 md:grid-cols-[180px_1fr_260px]", className)}>
      {confirmDialog}
      <nav aria-label="Folders" className="flex gap-1 overflow-x-auto md:flex-col">
        {[{ name: null as string | null, count: folders.reduce((a, f) => a + f.count, 0) }, ...folders].map((f) => (
          <button
            key={f.name ?? "__all"}
            type="button"
            onClick={() => setFolder(f.name)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition",
              folder === f.name ? "bg-teal-50 font-medium text-teal-900" : "text-neutral-600 hover:bg-neutral-50",
            )}
          >
            <Folder className="size-4 shrink-0" aria-hidden />
            <span className="flex-1 truncate">{f.name ?? "All images"}</span>
            <span className="text-xs text-neutral-400">{f.count}</span>
          </button>
        ))}
      </nav>
      <div className="flex min-h-0 flex-col gap-3">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400" aria-hidden />
          <input className={cn(input, "pl-9")} placeholder="Search by file name or alt text" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search images" />
        </label>
        <div className="grid min-h-0 grid-cols-3 content-start gap-2 overflow-y-auto sm:grid-cols-4">
          {items.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => void select(m)}
              onDoubleClick={() => onPick?.(m)}
              className={cn(
                "group relative aspect-square overflow-hidden rounded-lg bg-neutral-100 ring-2 ring-transparent transition focus-visible:outline-none focus-visible:ring-teal-500",
                selected?.id === m.id && "ring-teal-600",
              )}
              aria-label={m.alt || m.fileName}
              aria-pressed={selected?.id === m.id}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-105" />
              {!m.alt ? <span className="absolute bottom-1 left-1 rounded bg-amber-100 px-1.5 text-[10px] font-medium text-amber-900">No alt</span> : null}
              {selected?.id === m.id ? (
                <span className="absolute right-1 top-1 inline-flex size-5 items-center justify-center rounded-full bg-teal-600 text-white">
                  <Check className="size-3" aria-hidden />
                </span>
              ) : null}
            </button>
          ))}
          {!loading && !items.length ? (
            <p className="col-span-full rounded-lg border border-dashed border-neutral-200 p-8 text-center text-sm text-neutral-500">
              No images here yet. Images you upload in the page builder land in this library.
            </p>
          ) : null}
          {loading ? (
            <div className="col-span-full flex justify-center p-4">
              <Loader2 className="size-5 animate-spin text-neutral-400" aria-hidden />
            </div>
          ) : null}
          {cursor && !loading ? (
            <button type="button" onClick={() => void load(cursor)} className="col-span-full rounded-lg border border-neutral-200 py-2 text-sm hover:bg-neutral-50">
              Load more
            </button>
          ) : null}
        </div>
      </div>
      <aside className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3">
        {selected ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={selected.url} alt="" className="aspect-video w-full rounded-lg bg-white object-contain" />
            <p className="truncate text-xs text-neutral-500" title={selected.fileName}>
              {selected.fileName} · {selected.width}×{selected.height} · {kb(selected.sizeBytes)}
            </p>
            <label className="flex flex-col gap-1 text-xs font-medium text-neutral-700">
              Alt text
              <input key={`alt-${selected.id}`} className={input} defaultValue={selected.alt} maxLength={200} onBlur={(e) => e.target.value !== selected.alt && void save({ alt: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-neutral-700">
              Folder
              <input
                key={`folder-${selected.id}`}
                className={input}
                defaultValue={selected.folder}
                list="cms-media-folders"
                maxLength={40}
                onBlur={(e) => e.target.value.trim() && e.target.value !== selected.folder && void save({ folder: e.target.value })}
              />
              <datalist id="cms-media-folders">
                {folders.map((f) => (
                  <option key={f.name} value={f.name} />
                ))}
              </datalist>
            </label>
            <div className="text-xs text-neutral-600">
              {usage === null ? (
                "Checking where it is used…"
              ) : inUse ? (
                <>
                  Used on:{" "}
                  {[...usage.pages.map((p) => p.title), ...usage.shared.map((s) => `${s} (shared block)`)].join(", ")}
                </>
              ) : (
                "Not used on any page."
              )}
            </div>
            <div className="mt-auto flex gap-2">
              {onPick ? (
                <button type="button" onClick={() => onPick(selected)} className="flex-1 rounded-lg bg-teal-700 py-2 text-sm font-medium text-white hover:bg-teal-800">
                  Use this image
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void remove()}
                disabled={usage === null || inUse > 0}
                title={inUse ? "Remove it from those pages first" : "Delete image"}
                className="uv-btn-danger h-9 gap-1 rounded-lg px-3 text-sm disabled:opacity-40"
              >
                <Trash2 className="size-4" aria-hidden />
                {onPick ? null : "Delete"}
              </button>
            </div>
          </>
        ) : (
          <p className="m-auto text-center text-sm text-neutral-500">Select an image to see details.</p>
        )}
        {msg ? <p className="text-xs text-neutral-600" role="status">{msg}</p> : null}
      </aside>
    </div>
  );
}

/** Full-screen dialog around the library for picking an image. */
export function MediaPickerDialog({ onClose, onPick }: { onClose: () => void; onPick: (m: MediaItem) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-neutral-950/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Media library">
      <div className="flex h-[min(720px,90vh)] w-full max-w-5xl flex-col gap-4 rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-900">Media library</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100" aria-label="Close">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <MediaLibrary onPick={onPick} className="min-h-0 flex-1" />
      </div>
    </div>
  );
}
