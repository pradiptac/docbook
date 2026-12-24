"use client";

import { useEffect, useState } from "react";
import { MessageCircleQuestion, Plus, Trash2 } from "lucide-react";

type Q = { id: string; text: string; done: boolean };

/** A note of what to ask the doctor; they see open questions before the next visit. */
export function VisitQuestions({
  appointmentId,
  doctorName,
  upcoming,
}: {
  appointmentId: string;
  doctorName: string;
  upcoming: boolean;
}) {
  const [items, setItems] = useState<Q[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch(
      `/api/v1/me/visits/${encodeURIComponent(appointmentId)}/questions`,
    );
    if (res.ok) setItems((await res.json()) as Q[]);
  }
  useEffect(() => {
    let live = true;
    fetch(`/api/v1/me/visits/${encodeURIComponent(appointmentId)}/questions`)
      .then((res) => (res.ok ? (res.json() as Promise<Q[]>) : null))
      .then((list) => {
        if (live && list) setItems(list);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [appointmentId]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim().length < 3) return;
    setBusy(true);
    setError(null);
    const res = await fetch(
      `/api/v1/me/visits/${encodeURIComponent(appointmentId)}/questions`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      },
    );
    setBusy(false);
    if (!res.ok) {
      const b = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(b?.message ?? "Could not save.");
      return;
    }
    setText("");
    void load();
  }

  async function toggle(q: Q) {
    setItems(
      (cur) =>
        cur?.map((x) => (x.id === q.id ? { ...x, done: !x.done } : x)) ?? null,
    );
    await fetch(`/api/v1/me/visit-questions/${q.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ done: !q.done }),
    });
  }

  async function remove(q: Q) {
    setItems((cur) => cur?.filter((x) => x.id !== q.id) ?? null);
    await fetch(`/api/v1/me/visit-questions/${q.id}`, { method: "DELETE" });
  }

  const open = items?.filter((q) => !q.done) ?? [];
  const done = items?.filter((q) => q.done) ?? [];

  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
          <MessageCircleQuestion className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold">
            {upcoming
              ? "Questions for this visit"
              : "Questions for your next visit"}
          </h2>
          <p className="text-xs text-muted-foreground">
            Write them down when you think of them. {doctorName} sees open
            questions before you meet.
          </p>
        </div>
      </div>
      {open.length ? (
        <ul className="flex flex-col gap-1.5">
          {open.map((q) => (
            <li
              key={q.id}
              className="flex items-start gap-2 rounded-xl border border-border px-3 py-2"
            >
              <input
                type="checkbox"
                checked={false}
                onChange={() => toggle(q)}
                aria-label={`Mark asked: ${q.text}`}
                className="mt-0.5 size-4 shrink-0 accent-[var(--color-brand,#0e7c74)]"
              />
              <span className="min-w-0 flex-1 text-sm">{q.text}</span>
              <button
                type="button"
                onClick={() => remove(q)}
                aria-label="Delete question"
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : items ? (
        <p className="text-sm text-muted-foreground">No questions yet.</p>
      ) : null}
      <form onSubmit={add} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 200))}
          placeholder="e.g. Can I stop the tablet once I feel better?"
          className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-sm"
        />
        <button
          type="submit"
          disabled={busy || text.trim().length < 3}
          className="uv-btn-primary h-10 text-sm"
        >
          <Plus className="size-4" aria-hidden />
          Add
        </button>
      </form>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {done.length ? (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            Asked ({done.length})
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {done.map((q) => (
              <li key={q.id} className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked
                  onChange={() => toggle(q)}
                  aria-label={`Mark not asked: ${q.text}`}
                  className="mt-0.5 size-4 shrink-0"
                />
                <span className="text-muted-foreground line-through">
                  {q.text}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
