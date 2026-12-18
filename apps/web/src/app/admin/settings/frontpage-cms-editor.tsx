"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

type Block = { id: string; enabled: boolean; order: number };

type Draft = {
  blocks?: Block[];
  hero?: {
    eyebrow?: Record<string, string>;
    headline?: Record<string, string>;
    subheadline?: Record<string, string>;
  };
  [key: string]: unknown;
};

export function FrontpageCmsEditor({
  initialDraft,
  status,
  version,
  publishedAt,
}: {
  initialDraft: Draft;
  status: string;
  version: number;
  publishedAt: string | Date | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Draft>(initialDraft);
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
    const res = await fetch("/api/v1/admin/cms/frontpage", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ draftData: draft }),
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
    const saveRes = await fetch("/api/v1/admin/cms/frontpage", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ draftData: draft }),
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
          <span>Published {new Date(publishedAt).toLocaleString("en-IN")}</span>
        ) : (
          <span>Not published yet — live site keeps the built-in homepage.</span>
        )}
      </div>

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
                    eyebrow: { ...(prev.hero?.eyebrow ?? {}), en: e.target.value },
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

      {error ? (
        <p className="text-sm text-red-700" role="alert">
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
