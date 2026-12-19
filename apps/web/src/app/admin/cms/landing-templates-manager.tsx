"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type LandingTemplateRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isEnabled: boolean;
  isDefault: boolean;
  sortOrder: number;
  targetType: "DOCTOR" | "CLINIC" | "HOME" | "GENERAL";
  usageCount: number;
};

const TARGET_COPY: Record<
  LandingTemplateRow["targetType"],
  { context: string; usage: string }
> = {
  DOCTOR: {
    context: "Layouts for public doctor pages (/doctor/[slug]).",
    usage: "doctors",
  },
  CLINIC: {
    context: "Layouts for public clinic pages (/clinic/[slug]).",
    usage: "clinics",
  },
  HOME: {
    context: "Layouts for the public homepage and home CMS surfaces.",
    usage: "pages",
  },
  GENERAL: {
    context: "Layouts for general marketing and content pages.",
    usage: "pages",
  },
};

export function LandingTemplatesManager({
  templates,
  targetType,
}: {
  templates: LandingTemplateRow[];
  targetType: LandingTemplateRow["targetType"];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const copy = TARGET_COPY[targetType];

  async function toggleEnabled(id: string, isEnabled: boolean) {
    setError(null);
    const res = await fetch(`/api/v1/admin/landing-templates/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isEnabled }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Could not update template.");
      return;
    }
    startTransition(() => router.refresh());
  }

  async function setDefault(id: string) {
    setError(null);
    const res = await fetch(`/api/v1/admin/landing-templates/${id}/default`, {
      method: "POST",
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Could not set default.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{copy.context}</p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {templates.map((t) => (
          <article key={t.id} className="uv-panel flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-heading text-lg font-semibold tracking-tight">
                  {t.name}
                </h3>
                <p className="text-xs text-muted-foreground">{t.key}</p>
              </div>
              {t.isDefault ? (
                <span className="shrink-0 rounded-full bg-[var(--db-brand-soft,#E7F1F0)] px-2 py-0.5 text-xs font-medium text-[var(--db-brand-ink,#0A4F4C)]">
                  Default
                </span>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">
              {t.description ?? "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              Used by {t.usageCount} {copy.usage}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={t.isEnabled}
                  disabled={pending}
                  onChange={(e) => toggleEnabled(t.id, e.target.checked)}
                />
                Enabled
              </label>
              {!t.isDefault ? (
                <button
                  type="button"
                  className="uv-btn-secondary h-9 px-3 text-sm"
                  disabled={pending || !t.isEnabled}
                  onClick={() => setDefault(t.id)}
                >
                  Set as default
                </button>
              ) : null}
              <a
                href={`/admin/landing-preview/${encodeURIComponent(t.key)}`}
                className="uv-btn-secondary h-9 px-3 text-sm"
              >
                Preview
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
