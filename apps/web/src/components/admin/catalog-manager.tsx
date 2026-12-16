"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type CatalogRow = {
  id: string;
  name: string;
  slug: string;
  sortOrder?: number;
  isActive?: boolean;
};

type Props = {
  kind:
    | "specialities"
    | "qualifications"
    | "departments"
    | "councils"
    | "languages"
    | "states";
  title: string;
  placeholder: string;
  initial: CatalogRow[];
};

export function CatalogManager({ kind, title, placeholder, initial }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    const res = await fetch(`/api/v1/admin/${kind}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Create failed.");
      return;
    }
    setName("");
    startTransition(() => router.refresh());
  }

  async function toggleActive(row: CatalogRow) {
    setError(null);
    const res = await fetch(`/api/v1/admin/${kind}/${encodeURIComponent(row.id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: !(row.isActive ?? true) }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Update failed.");
      return;
    }
    startTransition(() => router.refresh());
  }

  async function remove(id: string) {
    setError(null);
    const res = await fetch(`/api/v1/admin/${kind}/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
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
      <div className="uv-panel flex flex-wrap items-end gap-2 p-5">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input
            className="uv-field h-10 min-w-[14rem]"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={placeholder}
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary h-10"
          disabled={pending || name.trim().length < 2}
          onClick={() => void create()}
        >
          Add {title.toLowerCase().replace(/ies$/, "y").replace(/s$/, "")}
        </button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <ul className="flex flex-col gap-2">
        {initial.map((row) => (
          <li
            key={row.id}
            className="uv-panel flex items-center justify-between gap-3 p-4 text-sm"
          >
            <div>
              <p className="font-medium">
                {row.name}
                {row.isActive === false ? (
                  <span className="ml-2 text-xs text-muted-foreground">
                    (inactive)
                  </span>
                ) : null}
              </p>
              <p className="text-muted-foreground">/{row.slug}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="uv-btn-secondary h-9 px-3 text-xs"
                disabled={pending}
                onClick={() => void toggleActive(row)}
              >
                {row.isActive === false ? "Activate" : "Deactivate"}
              </button>
              <button
                type="button"
                className="uv-btn-secondary h-9 px-3 text-xs"
                disabled={pending}
                onClick={() => void remove(row.id)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
