"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { formatDateTime } from "@/lib/format-ist";

const SummernoteEditor = dynamic(
  () =>
    import("./summernote-editor").then((m) => ({ default: m.SummernoteEditor })),
  {
    ssr: false,
    loading: () => (
      <div className="uv-panel flex h-[280px] items-center justify-center text-sm text-muted-foreground">
        Loading editor…
      </div>
    ),
  },
);

type Block = { id: string; enabled: boolean; order: number };

type Draft = {
  blocks?: Block[];
  hero?: {
    eyebrow?: Record<string, string>;
    headline?: Record<string, string>;
    subheadline?: Record<string, string>;
  };
  bodyHtml?: string;
  [key: string]: unknown;
};

type TemplateOption = {
  id: string;
  key: string;
  name: string;
  isDefault: boolean;
};

export function FrontpageCmsEditor({
  initialDraft,
  initialBodyHtml,
  initialTemplateId,
  initialSeoTitle,
  initialSeoDescription,
  initialOgImageUrl,
  templates,
  status,
  version,
  publishedAt,
}: {
  initialDraft: Draft;
  initialBodyHtml?: string | null;
  initialTemplateId?: string | null;
  initialSeoTitle?: string | null;
  initialSeoDescription?: string | null;
  initialOgImageUrl?: string | null;
  templates: TemplateOption[];
  status: string;
  version: number;
  publishedAt: string | Date | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Draft>(initialDraft);
  const [bodyHtml, setBodyHtml] = useState(
    initialBodyHtml ??
      (typeof initialDraft.bodyHtml === "string" ? initialDraft.bodyHtml : "") ??
      "",
  );
  const [templateId, setTemplateId] = useState(initialTemplateId ?? "");
  const [seoTitle, setSeoTitle] = useState(initialSeoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(
    initialSeoDescription ?? "",
  );
  const [ogImageUrl, setOgImageUrl] = useState(initialOgImageUrl ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const blocks = useMemo(() => {
    const list = [...(draft.blocks ?? [])];
    list.sort((a, b) => a.order - b.order);
    return list;
  }, [draft.blocks]);

  function updateBlock(id: string, patch: Partial<Block>) {
    setDraft((prev) => ({
      ...prev,
      blocks: (prev.blocks ?? []).map((b) =>
        b.id === id ? { ...b, ...patch } : b,
      ),
    }));
  }

  async function saveDraft() {
    setError(null);
    setMessage(null);
    const payload = {
      draftData: { ...draft, bodyHtml },
      bodyHtml,
      landingTemplateId: templateId || null,
      seoTitle: seoTitle.trim() || null,
      seoDescription: seoDescription.trim() || null,
      ogImageUrl: ogImageUrl.trim() || null,
    };
    const res = await fetch("/api/v1/admin/cms/frontpage", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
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
    setError(null);
    setMessage(null);
    if (!seoTitle.trim() || !seoDescription.trim()) {
      setError("SEO title and description are required before publishing.");
      return;
    }
    const payload = {
      draftData: { ...draft, bodyHtml },
      bodyHtml,
      landingTemplateId: templateId || null,
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      ogImageUrl: ogImageUrl.trim() || null,
    };
    const saveRes = await fetch("/api/v1/admin/cms/frontpage", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!saveRes.ok) {
      setError("Could not save draft before publish.");
      return;
    }
    const res = await fetch("/api/v1/admin/cms/frontpage/publish", {
      method: "POST",
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Publish failed.");
      return;
    }
    setMessage("Published. Homepage revalidated.");
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <span>
          Status: <strong className="text-foreground">{status}</strong>
        </span>
        <span>Version {version}</span>
        {publishedAt ? (
          <span>Published {formatDateTime(publishedAt)}</span>
        ) : (
          <span>Not published yet — live site keeps the built-in homepage.</span>
        )}
      </div>

      {templates.length > 0 ? (
        <label className="flex max-w-md flex-col gap-1.5">
          <span className="text-sm font-medium">Home template</span>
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
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="uv-panel flex flex-col gap-2 p-4">
          <p className="uv-label">Blocks</p>
          {blocks.map((b) => (
            <label
              key={b.id}
              className="flex items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-sm hover:bg-foreground/[.04]"
            >
              <span className="capitalize">{b.id}</span>
              <input
                type="checkbox"
                checked={b.enabled}
                onChange={(e) =>
                  updateBlock(b.id, { enabled: e.target.checked })
                }
              />
            </label>
          ))}
        </aside>

        <div className="uv-panel flex flex-col gap-4 p-5">
          <p className="uv-label">Hero copy (English)</p>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Eyebrow</span>
            <input
              className="uv-field"
              value={draft.hero?.eyebrow?.en ?? ""}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  hero: {
                    ...prev.hero,
                    eyebrow: {
                      ...(prev.hero?.eyebrow ?? {}),
                      en: e.target.value,
                    },
                  },
                }))
              }
              placeholder="Leave blank to use i18n default"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Headline</span>
            <input
              className="uv-field"
              value={draft.hero?.headline?.en ?? ""}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  hero: {
                    ...prev.hero,
                    headline: {
                      ...(prev.hero?.headline ?? {}),
                      en: e.target.value,
                    },
                  },
                }))
              }
              placeholder="Leave blank to use i18n default"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Subheadline</span>
            <textarea
              className="uv-field min-h-24"
              value={draft.hero?.subheadline?.en ?? ""}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  hero: {
                    ...prev.hero,
                    subheadline: {
                      ...(prev.hero?.subheadline ?? {}),
                      en: e.target.value,
                    },
                  },
                }))
              }
              placeholder="Leave blank to use i18n default"
            />
          </label>
        </div>
      </div>

      <div className="uv-panel flex flex-col gap-3 p-5">
        <p className="uv-label">Page body (Summernote)</p>
        <p className="text-sm text-muted-foreground">
          Optional rich content rendered below the homepage hero blocks.
        </p>
        <SummernoteEditor
          value={bodyHtml}
          onChange={setBodyHtml}
          disabled={pending}
          height={300}
          placeholder="Add homepage body content…"
        />
      </div>

      <div className="uv-panel flex flex-col gap-4 p-5">
        <div>
          <p className="uv-label">SEO</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Required for publish. Powers title tags, Open Graph, and sitemap.
          </p>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">SEO title</span>
          <input
            className="uv-field"
            value={seoTitle}
            maxLength={120}
            onChange={(e) => setSeoTitle(e.target.value)}
            placeholder="Docbook — find doctors & clinics"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">SEO description</span>
          <textarea
            className="uv-field min-h-24"
            value={seoDescription}
            maxLength={320}
            onChange={(e) => setSeoDescription(e.target.value)}
            placeholder="Discover approved doctors and clinics across India…"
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
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-[var(--db-brand-ink,#0A4F4C)]">{message}</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="uv-btn-secondary h-10 px-4"
          disabled={pending}
          onClick={() => void saveDraft()}
        >
          Save draft
        </button>
        <a
          href="/?cmsPreview=1"
          target="_blank"
          rel="noreferrer"
          className="uv-btn-secondary inline-flex h-10 items-center px-4"
        >
          Preview draft
        </a>
        <button
          type="button"
          className="uv-btn-primary h-10 px-4"
          disabled={pending}
          onClick={() => void publish()}
        >
          Publish
        </button>
      </div>
    </div>
  );
}
