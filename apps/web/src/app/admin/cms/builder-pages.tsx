"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, FileText, Home, Loader2, MapPinned, Megaphone, PencilRuler, Plus, Trash2, X } from "lucide-react";
import { STARTER_TEMPLATES } from "@docbook/business-logic/page-builder";
import { cn } from "@/lib/utils";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { formatDateTime } from "@/lib/format-ist";

export type BuilderPageRow = {
  slug: string;
  title: string;
  category: string;
  status: string;
  version: number;
  isPublished: boolean;
  usesBuilder: boolean;
  updatedAt: string;
  scheduledAt: string | null;
};

const fmt = (iso: string) => formatDateTime(iso);

const COLUMNS: DataListColumn[] = [
  { id: "title", header: "Page" },
  { id: "path", header: "Address" },
  { id: "state", header: "Status" },
  { id: "kind", header: "Built with" },
  { id: "edited", header: "Edited" },
  { id: "scheduled", header: "Scheduled" },
  { id: "actions", header: "Actions", actions: true },
];

/** Admin → CMS → Page builder: every page, with a gallery to start new ones. */
export function BuilderPages({ pages }: { pages: BuilderPageRow[] }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  return (
    <div className="flex flex-col gap-4">
      {confirmDialog}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-br from-teal-50 via-white to-sky-50 p-5 ring-1 ring-brand/20">
        <div>
          <h2 className="text-lg font-semibold">Visual page builder</h2>
          <p className="max-w-xl text-sm text-muted-foreground">
            Build the home page and landing pages from ready-made sections: live preview, drag to reorder, 10 languages, version history and scheduled publishing.
          </p>
        </div>
        <button type="button" onClick={() => setCreating(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
          <Plus className="size-4" aria-hidden /> New page
        </button>
      </div>

      <DataList
        listId="admin-cms-pages"
        label="Pages"
        columns={COLUMNS}
        cardsClassName="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        rows={pages.map((p) => {
          const home = p.category === "home" || p.slug === "frontpage";
          const template = p.category === "template";
          const Icon = home ? Home : template ? MapPinned : p.category === "landing" ? Megaphone : FileText;
          const path = home
            ? "/"
            : template
              ? p.slug === "doctor-profile-template"
                ? "Under every doctor profile"
                : p.slug === "clinic-profile-template"
                  ? "Under every clinic profile"
                  : "/doctors/{city}/{speciality}"
              : `/pages/${p.slug}`;
          const buttons = (
            <div className="flex gap-2">
              <Link href={`/cms-builder/${encodeURIComponent(p.slug)}`} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
                <PencilRuler className="size-4" aria-hidden /> Open builder
              </Link>
              {p.isPublished && !template ? (
                <a href={path} target="_blank" rel="noreferrer" aria-label={`View ${p.title}`} className="inline-flex items-center justify-center rounded-lg border border-border px-3 hover:bg-foreground/[.04]">
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              ) : null}
              {!home && !template ? (
                <button
                  type="button"
                  aria-label={`Delete ${p.title}`}
                  disabled={busy === p.slug}
                  onClick={async () => {
                    const ok = await confirm({
                      title: `Delete “${p.title}”?`,
                      description: "Its address stops working and its history is removed.",
                      confirmLabel: "Delete page",
                      destructive: true,
                    });
                    if (!ok) return;
                    setBusy(p.slug);
                    await fetch(`/api/v1/admin/cms/builder/${encodeURIComponent(p.slug)}`, { method: "DELETE" });
                    setBusy(null);
                    router.refresh();
                  }}
                  className="inline-flex items-center justify-center rounded-lg border border-border px-3 text-destructive hover:bg-destructive-soft"
                >
                  {busy === p.slug ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
                </button>
              ) : null}
            </div>
          );
          return {
            id: p.slug,
            cells: {
              title: { v: p.title, node: <span className="font-medium">{p.title}</span> },
              path: { v: path },
              state: { v: p.isPublished ? "Live" : "Draft" },
              kind: { v: p.usesBuilder ? "Sections" : "Classic text page" },
              edited: { v: fmt(p.updatedAt), sort: p.updatedAt },
              scheduled: { v: p.scheduledAt ? fmt(p.scheduledAt) : null, sort: p.scheduledAt },
              actions: { v: null, node: buttons },
            },
            card: (
              <div className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{path}</p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", p.isPublished ? "bg-emerald-50 text-emerald-800" : "bg-muted text-muted-foreground")}>
                    {p.isPublished ? "Live" : "Draft"}
                  </span>
                </div>
                {template ? (
                  <p className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs text-sky-900">
                    {p.slug === "doctor-profile-template" ? (
                      <>Shown under every doctor profile once published. Use <code>{"{doctor}"}</code>, <code>{"{speciality}"}</code> and <code>{"{city}"}</code> in any text.</>
                    ) : p.slug === "clinic-profile-template" ? (
                      <>Shown under every clinic profile once published. Use <code>{"{clinic}"}</code> and <code>{"{city}"}</code> in any text.</>
                    ) : (
                      <>Template for every city × speciality page. Write <code>{"{city}"}</code> and <code>{"{speciality}"}</code> in any text; until it is published, those pages keep the simple list.</>
                    )}
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  {p.usesBuilder ? "Built with sections" : "Classic text page, opens as sections"} · edited {fmt(p.updatedAt)}
                  {p.scheduledAt ? <span className="text-info"> · scheduled {fmt(p.scheduledAt)}</span> : null}
                </p>
                <div className="mt-auto">{buttons}</div>
              </div>
            ),
          };
        })}
      />
      {creating ? <NewPageDialog onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

function NewPageDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [templateId, setTemplateId] = useState("speciality");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<"landing" | "general">("landing");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dialogRef = useDialogKeys<HTMLFormElement>(true, onClose);
  const autoSlug = (t: string) => t.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const inputCls = "w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-brand focus:ring-3 focus:ring-brand/15";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4" onClick={onClose}>
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="New page"
        className="max-h-[90dvh] w-full max-w-3xl overflow-auto rounded-2xl bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const res = await fetch("/api/v1/admin/cms/builder", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title, slug, category, templateId }),
          }).catch(() => null);
          if (!res) {
            setBusy(false);
            return setError("Could not reach the server. Please try again.");
          }
          const json = (await res.json().catch(() => ({}))) as { message?: string; page?: { slug: string } };
          setBusy(false);
          if (!res.ok || !json.page) return setError(json.message ?? "Could not create the page.");
          router.push(`/cms-builder/${encodeURIComponent(json.page.slug)}`);
        }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Start a new page</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1 hover:bg-foreground/[.06]">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <p className="mb-2 text-sm font-medium">Choose a starting point</p>
        <ul className="mb-5 grid gap-2 sm:grid-cols-3">
          {STARTER_TEMPLATES.filter((t) => t.id !== "home").map((t) => (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={templateId === t.id}
                onClick={() => setTemplateId(t.id)}
                className={cn("flex h-full w-full flex-col gap-1 rounded-xl border p-3 text-left transition", templateId === t.id ? "border-brand bg-teal-50/60 ring-3 ring-brand/20" : "border-border hover:border-foreground/25")}
              >
                <span className="text-sm font-semibold">{t.name}</span>
                <span className="text-xs leading-snug text-muted-foreground">{t.description}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Page name</span>
            <input
              className={inputCls}
              required
              maxLength={120}
              value={title}
              placeholder="e.g. Skin care in Pune"
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugTouched) setSlug(autoSlug(e.target.value));
              }}
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Address</span>
            <div className="flex items-center rounded-lg border border-border focus-within:border-brand">
              <span className="pl-3 text-sm text-muted-foreground">/pages/</span>
              <input
                className="w-full rounded-lg px-1 py-2 text-sm outline-none"
                required
                pattern="[a-z0-9](?:[a-z0-9-]*[a-z0-9])?"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase());
                }}
              />
            </div>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Type</span>
            <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as "landing")}>
              <option value="landing">Landing page (campaigns, specialities, cities)</option>
              <option value="general">General page (about, policies, help)</option>
            </select>
          </label>
        </div>
        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm hover:bg-foreground/[.06]">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
            {busy ? "Creating…" : "Create and open builder"}
          </button>
        </div>
      </form>
    </div>
  );
}
