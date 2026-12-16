"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Row = {
  id: string;
  path: string;
  title: string;
  description: string;
  noIndex: boolean;
};

export function SeoManager({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [path, setPath] = useState("/");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    const res = await fetch("/api/v1/admin/seo-pages", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path, title, description, noIndex: false }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Save failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  async function remove(id: string) {
    const res = await fetch(
      `/api/v1/admin/seo-pages/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
    if (!res.ok && res.status !== 204) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Delete failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  return (
    <section className="uv-fade-up-delay flex flex-col gap-4">
      <div className="uv-panel flex flex-col gap-3 p-5">
        <label className="flex flex-col gap-1 text-sm">
          Path
          <input
            className="uv-field"
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="/"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Title
          <input
            className="uv-field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Description
          <textarea
            className="uv-field min-h-24"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          disabled={pending || !title.trim() || !description.trim()}
          onClick={() => void save()}
        >
          Save SEO page
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
      <ul className="flex flex-col gap-2">
        {initial.map((row) => (
          <li
            key={row.id}
            className="uv-panel flex items-start justify-between gap-3 p-4 text-sm"
          >
            <div>
              <p className="font-medium">{row.path}</p>
              <p>{row.title}</p>
              <p className="text-muted-foreground">{row.description}</p>
            </div>
            <button
              type="button"
              className="uv-btn-secondary h-9 shrink-0 px-3 text-xs"
              disabled={pending}
              onClick={() => void remove(row.id)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
