"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

const SummernoteEditor = dynamic(
  () =>
    import("./summernote-editor").then((m) => ({ default: m.SummernoteEditor })),
  {
    ssr: false,
    loading: () => (
      <div className="uv-panel flex h-[240px] items-center justify-center text-sm text-muted-foreground">
        Loading editor…
      </div>
    ),
  },
);

export type CmsPageRow = {
  id: string;
  slug: string;
  title: string;
  category: string;
  status: string;
  version: number;
  bodyHtml: string | null;
  landingTemplateId: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImageUrl: string | null;
  publishedAt: string | Date | null;
  draftData: unknown;
};

type TemplateOption = {
  id: string;
  key: string;
  name: string;
  isDefault: boolean;
};

export function GeneralPagesManager({
  pages,
  templates,
}: {
  pages: CmsPageRow[];
  templates: TemplateOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selectedSlug, setSelectedSlug] = useState(
    pages.find((p) => p.category === "general")?.slug ?? "",
  );
  const [creating, setCreating] = useState(false);
  const [newSlug, setNewSlug] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const selected = useMemo(
    () => pages.find((p) => p.slug === selectedSlug) ?? null,
    [pages, selectedSlug],
  );

  const [title, setTitle] = useState(selected?.title ?? "");
  const [bodyHtml, setBodyHtml] = useState(selected?.bodyHtml ?? "");
  const [templateId, setTemplateId] = useState(
    selected?.landingTemplateId ?? "",
  );
  const [seoTitle, setSeoTitle] = useState(selected?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(
    selected?.seoDescription ?? "",
  );
  const [ogImageUrl, setOgImageUrl] = useState(selected?.ogImageUrl ?? "");

  function loadPage(slug: string) {
    const page = pages.find((p) => p.slug === slug);
    setSelectedSlug(slug);
    setCreating(false);
    setTitle(page?.title ?? "");
    setBodyHtml(page?.bodyHtml ?? "");
    setTemplateId(page?.landingTemplateId ?? "");
    setSeoTitle(page?.seoTitle ?? "");
    setSeoDescription(page?.seoDescription ?? "");
    setOgImageUrl(page?.ogImageUrl ?? "");
    setError(null);
    setMessage(null);
  }

  async function createPage() {
    setError(null);
    setMessage(null);
    const res = await fetch("/api/v1/admin/cms/pages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: newSlug.trim(),
        title: newTitle.trim(),
        category: "general",
        bodyHtml: "",
        landingTemplateId: templateId || null,
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Could not create page.");
      return;
    }
    const data = (await res.json()) as { page: CmsPageRow };
    setMessage("Page created.");
    setCreating(false);
    setNewSlug("");
    setNewTitle("");
    startTransition(() => {
      router.refresh();
      setSelectedSlug(data.page.slug);
    });
  }

  async function saveDraft() {
    if (!selectedSlug) return;
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/v1/admin/cms/pages/${selectedSlug}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title,
        bodyHtml,
        landingTemplateId: templateId || null,
        seoTitle: seoTitle || null,
        seoDescription: seoDescription || null,
        ogImageUrl: ogImageUrl || null,
        draftData: { bodyHtml },
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Save failed.");
      return;
    }
    setMessage("Draft saved.");
    startTransition(() => router.refresh());
  }

  async function publish() {
    if (!selectedSlug) return;
    setError(null);
    setMessage(null);
    if (!seoTitle.trim() || !seoDescription.trim()) {
      setError("SEO title and description are required before publishing.");
      return;
    }
    const saveRes = await fetch(`/api/v1/admin/cms/pages/${selectedSlug}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title,
        bodyHtml,
        landingTemplateId: templateId || null,
        seoTitle: seoTitle.trim(),
        seoDescription: seoDescription.trim(),
        ogImageUrl: ogImageUrl.trim() || null,
        draftData: { bodyHtml },
      }),
    });
    if (!saveRes.ok) {
      setError("Could not save draft before publish.");
      return;
    }
    const res = await fetch(
      `/api/v1/admin/cms/pages/${selectedSlug}/publish`,
      { method: "POST" },
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Publish failed.");
      return;
    }
    setMessage("Published.");
    startTransition(() => router.refresh());
  }

  const generalPages = pages.filter((p) => p.category === "general");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Create and edit general content pages with Summernote.
        </p>
        <button
          type="button"
          className="uv-btn-secondary h-9 px-3 text-sm"
          onClick={() => {
            setCreating(true);
            setSelectedSlug("");
            setTitle("");
            setBodyHtml("");
            setTemplateId("");
            setSeoTitle("");
            setSeoDescription("");
            setOgImageUrl("");
            setError(null);
            setMessage(null);
          }}
        >
          New page
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="uv-panel flex flex-col gap-1 p-3">
          <p className="uv-label px-2 pb-1">Pages</p>
          {generalPages.length === 0 ? (
            <p className="px-2 text-sm text-muted-foreground">No pages yet.</p>
          ) : (
            generalPages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => loadPage(p.slug)}
                className={`rounded-md px-2 py-1.5 text-left text-sm ${
                  selectedSlug === p.slug && !creating
                    ? "bg-foreground/5 font-medium"
                    : "text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground"
                }`}
              >
                <span className="block truncate">{p.title}</span>
                <span className="block truncate text-xs opacity-70">
                  /{p.slug} · {p.status}
                </span>
              </button>
            ))
          )}
        </aside>

        <div className="uv-panel flex flex-col gap-4 p-5">
          {creating ? (
            <>
              <p className="uv-label">New general page</p>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Slug</span>
                <input
                  className="uv-field font-mono"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value.toLowerCase())}
                  placeholder="about-us"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Title</span>
                <input
                  className="uv-field"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="About us"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Template</span>
                <select
                  className="uv-field"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  <option value="">Platform default</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.isDefault ? " (default)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="uv-btn-primary h-10 w-fit px-4"
                disabled={pending || !newSlug.trim() || !newTitle.trim()}
                onClick={() => void createPage()}
              >
                Create page
              </button>
            </>
          ) : selected ? (
            <>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span>
                  Status:{" "}
                  <strong className="text-foreground">{selected.status}</strong>
                </span>
                <span>Version {selected.version}</span>
                <span className="font-mono text-xs">/{selected.slug}</span>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Title</span>
                <input
                  className="uv-field"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Template</span>
                <select
                  className="uv-field"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  <option value="">Platform default</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.isDefault ? " (default)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">SEO title</span>
                <input
                  className="uv-field"
                  value={seoTitle}
                  maxLength={120}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder="Required to publish"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">SEO description</span>
                <textarea
                  className="uv-field min-h-20"
                  value={seoDescription}
                  maxLength={320}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder="Required to publish — shown in search results"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">OG image URL</span>
                <input
                  className="uv-field"
                  value={ogImageUrl}
                  onChange={(e) => setOgImageUrl(e.target.value)}
                  placeholder="https://…"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Public URL after publish:{" "}
                <span className="font-mono">/pages/{selected.slug}</span>
              </p>
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium">Body (Summernote)</span>
                <SummernoteEditor
                  value={bodyHtml}
                  onChange={setBodyHtml}
                  disabled={pending}
                  height={320}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="uv-btn-secondary h-10 px-4"
                  disabled={pending}
                  onClick={() => void saveDraft()}
                >
                  Save draft
                </button>
                <button
                  type="button"
                  className="uv-btn-primary h-10 px-4"
                  disabled={pending}
                  onClick={() => void publish()}
                >
                  Publish
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Select a page or create a new one.
            </p>
          )}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-[var(--db-brand-ink,#0A4F4C)]">{message}</p>
      ) : null}
    </div>
  );
}
