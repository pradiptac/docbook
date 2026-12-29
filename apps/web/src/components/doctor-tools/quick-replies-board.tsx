"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Sparkles, Trash2, Zap } from "lucide-react";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { askConfirm } from "@/components/ui/ask";

const COLUMNS: DataListColumn[] = [
  { id: "title", header: "Name" },
  { id: "body", header: "Reply" },
  { id: "uses", header: "Times used", align: "right" },
  { id: "actions", header: "Actions", actions: true },
];

type Reply = { id: string; title: string; body: string; uses: number };
type Starter = { title: string; body: string };

const TONES = [
  "bg-hue-teal-soft text-hue-teal",
  "bg-hue-sky-soft text-hue-sky",
  "bg-hue-lavender-soft text-hue-lavender",
  "bg-hue-peach-soft text-hue-peach",
  "bg-hue-mint-soft text-hue-mint",
];

export function QuickRepliesBoard({
  replies,
  starters,
}: {
  replies: Reply[];
  starters: Starter[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(
    replies.length ? null : "new",
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function start(r?: Reply) {
    setEditing(r ? r.id : "new");
    setTitle(r?.title ?? "");
    setBody(r?.body ?? "");
    setError(null);
  }

  async function send(url: string, method: string, data?: unknown) {
    setBusy(true);
    setError(null);
    const res = await fetch(url, {
      method,
      headers: data ? { "content-type": "application/json" } : undefined,
      body: data ? JSON.stringify(data) : undefined,
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const b = res
        ? ((await res.json().catch(() => null)) as { message?: string } | null)
        : null;
      setError(b?.message ?? "Could not save. Try again.");
      return false;
    }
    router.refresh();
    return true;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const ok =
      editing === "new"
        ? await send("/api/v1/doctors/me/quick-replies", "POST", {
            title,
            body,
          })
        : await send(`/api/v1/doctors/me/quick-replies/${editing}`, "PUT", {
            title,
            body,
          });
    if (ok) {
      setEditing(null);
      setTitle("");
      setBody("");
    }
  }

  const form = (
    <form
      onSubmit={save}
      className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-3"
    >
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Name
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 40))}
          placeholder="e.g. Report looks normal"
          className="uv-input h-10 text-sm text-foreground"
          required
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Reply
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value.slice(0, 1000))}
          rows={3}
          placeholder="Hello {patient}, …"
          className="uv-input py-2 text-sm text-foreground"
          required
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Write <code className="rounded bg-muted px-1">{"{patient}"}</code> for
        the patient&apos;s first name and{" "}
        <code className="rounded bg-muted px-1">{"{doctor}"}</code> for your
        name.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="uv-btn-primary h-9 text-sm"
        >
          Save reply
        </button>
        <button
          type="button"
          onClick={() => setEditing(null)}
          className="uv-btn-ghost h-9 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );

  const buttons = (r: Reply) => (
    <div className="flex shrink-0 gap-1">
      <button
        type="button"
        onClick={() => start(r)}
        aria-label={`Edit ${r.title}`}
        className="uv-btn-ghost size-8 p-0"
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          if (await askConfirm(`Delete "${r.title}"?`, { confirmLabel: "Delete", destructive: true }))
            void send(
              `/api/v1/doctors/me/quick-replies/${r.id}`,
              "DELETE",
            );
        }}
        aria-label={`Delete ${r.title}`}
        className="uv-btn-ghost size-8 p-0 hover:text-destructive"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </div>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-hue-amber-soft text-hue-amber">
              <Zap className="size-4" aria-hidden />
            </span>
            My replies{" "}
            <span className="font-normal text-muted-foreground">
              ({replies.length})
            </span>
          </h2>
          {editing !== "new" ? (
            <button
              type="button"
              onClick={() => start()}
              className="uv-btn-secondary h-9 gap-1.5 text-sm"
            >
              <Plus className="size-4" aria-hidden />
              New reply
            </button>
          ) : null}
        </div>
        {editing === "new" ? form : null}
        {replies.length === 0 && editing !== "new" ? (
          <p className="text-sm text-muted-foreground">
            No saved replies yet. Add one, or start from the ones beside.
          </p>
        ) : null}
        <DataList
          listId="doctor-quick-replies"
          label="My replies"
          columns={COLUMNS}
          cardsClassName="flex flex-col gap-2"
          rows={replies.map((r, i) => ({
            id: r.id,
            cells: {
              title: { v: r.title, node: <span className="font-medium">{r.title}</span> },
              body: { v: r.body },
              uses: { v: r.uses },
              actions: { v: null, node: buttons(r) },
            },
            detail: editing === r.id ? form : undefined,
            card:
              editing === r.id ? (
                form
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-border p-3">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${TONES[i % TONES.length]}`}>
                    <Zap className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{r.title}</p>
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">{r.body}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {r.uses ? `Used ${r.uses} time${r.uses === 1 ? "" : "s"}` : "Not used yet"}
                    </p>
                  </div>
                  {buttons(r)}
                </div>
              ),
          }))}
        />
      </section>

      {starters.length ? (
        <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
              <Sparkles className="size-4" aria-hidden />
            </span>
            Ready to use
          </h2>
          <ul className="flex flex-col gap-2">
            {starters.map((s) => (
              <li
                key={s.title}
                className="flex flex-col gap-2 rounded-xl bg-muted/50 p-3"
              >
                <p className="text-sm font-medium">{s.title}</p>
                <p className="text-xs text-muted-foreground">{s.body}</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void send("/api/v1/doctors/me/quick-replies", "POST", s)
                  }
                  className="uv-btn-secondary h-8 w-fit gap-1.5 text-xs"
                >
                  <Plus className="size-3.5" aria-hidden />
                  Add to my replies
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
