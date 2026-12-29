"use client";

import { useState } from "react";
import {
  BookOpenText,
  ChevronDown,
  Languages,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { DoctorHandoutLibrary } from "@docbook/business-logic";
import { parseHandout } from "@docbook/business-logic/handout-library";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { HandoutBlocks } from "./handout-blocks";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const MINE_COLUMNS: DataListColumn[] = [
  { id: "title", header: "Title" },
  { id: "langs", header: "Languages" },
  { id: "tags", header: "Suggested for" },
  { id: "uses", header: "Times given", align: "right" },
  { id: "actions", header: "Actions", actions: true },
];

const BUILTIN_COLUMNS: DataListColumn[] = [
  { id: "title", header: "Title" },
  { id: "hindi", header: "Hindi title" },
  { id: "tags", header: "Suggested for" },
];

type Mine = DoctorHandoutLibrary["mine"][number];
type Form = {
  id: string | null;
  title: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
  tags: string;
};

const EMPTY: Form = {
  id: null,
  title: "",
  titleHi: "",
  bodyEn: "",
  bodyHi: "",
  tags: "",
};
const PLACEHOLDER =
  "A short opening line.\n## What helps\n- First point\n- Second point\n## See a doctor again if\n- A warning sign";

function Preview({
  title,
  titleHi,
  en,
  hi,
}: {
  title: string;
  titleHi: string | null;
  en: string;
  hi: string | null;
}) {
  const [lang, setLang] = useState<"en" | "hi">("en");
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-muted/40 p-4">
      {hi ? (
        <div className="flex gap-1" role="tablist" aria-label="Language">
          {(["en", "hi"] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={lang === l}
              onClick={() => setLang(l)}
              className={`h-7 rounded-full px-3 text-xs ${lang === l ? "bg-brand text-white" : "bg-background text-muted-foreground"}`}
            >
              {l === "en" ? "English" : "हिन्दी"}
            </button>
          ))}
        </div>
      ) : null}
      <h3 className="font-heading text-base font-semibold" lang={lang}>
        {lang === "hi" && titleHi ? titleHi : title}
      </h3>
      <HandoutBlocks
        blocks={parseHandout(lang === "hi" && hi ? hi : en)}
        lang={lang}
      />
    </div>
  );
}

export function HandoutLibraryBoard({
  initial,
}: {
  initial: DoctorHandoutLibrary;
}) {
  const [data, setData] = useState(initial);
  const [form, setForm] = useState<Form | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  async function send(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.message ?? "Something went wrong.");
      setData(j);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function edit(h: Mine) {
    setForm({
      id: h.id,
      title: h.title,
      titleHi: h.titleHi ?? "",
      bodyEn: h.bodyEn,
      bodyHi: h.bodyHi ?? "",
      tags: h.tags.join(", "),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const controls = (h: Mine) => (
    <>
      <button
        type="button"
        aria-label={`Edit ${h.title}`}
        onClick={() => edit(h)}
        className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={`Delete ${h.title}`}
        disabled={busy}
        onClick={async () => {
          if (
            !(await confirm({
              title: "Delete this leaflet?",
              description:
                "Patients who already have it keep their copy.",
              confirmLabel: "Delete",
              destructive: true,
            }))
          )
            return;
          void send(
            `/api/v1/doctors/me/handouts/${h.id}`,
            "DELETE",
          );
        }}
        className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-hue-rose-soft hover:text-hue-rose"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      {confirmDialog}
      {form ? (
        <form
          className="uv-panel flex flex-col gap-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const body = {
              title: form.title,
              titleHi: form.titleHi,
              bodyEn: form.bodyEn,
              bodyHi: form.bodyHi,
              tags: form.tags,
            };
            void send(
              form.id
                ? `/api/v1/doctors/me/handouts/${form.id}`
                : "/api/v1/doctors/me/handouts",
              form.id ? "PATCH" : "POST",
              body,
            ).then((ok) => ok && setForm(null));
          }}
        >
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
              <Pencil className="size-5" aria-hidden />
            </span>
            <div className="flex flex-col">
              <h2 className="font-heading text-base font-medium">
                {form.id ? "Edit leaflet" : "New leaflet"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Start a line with &quot;## &quot; for a heading and &quot;-
                &quot; for a point. Leaflets already given keep their old text.
              </p>
            </div>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-sm font-medium">
                Title (English)
                <input
                  className="uv-field"
                  required
                  maxLength={120}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                Advice (English)
                <textarea
                  className="uv-field min-h-56 font-normal"
                  required
                  maxLength={6000}
                  placeholder={PLACEHOLDER}
                  value={form.bodyEn}
                  onChange={(e) => setForm({ ...form, bodyEn: e.target.value })}
                />
              </label>
            </div>
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-sm font-medium">
                Title in Hindi (optional)
                <input
                  className="uv-field"
                  lang="hi"
                  maxLength={120}
                  value={form.titleHi}
                  onChange={(e) =>
                    setForm({ ...form, titleHi: e.target.value })
                  }
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                Advice in Hindi (optional)
                <textarea
                  className="uv-field min-h-56 font-normal"
                  lang="hi"
                  maxLength={6000}
                  value={form.bodyHi}
                  onChange={(e) => setForm({ ...form, bodyHi: e.target.value })}
                />
              </label>
            </div>
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Words that suggest it (comma separated)
            <input
              className="uv-field"
              placeholder="e.g. migraine, headache"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
            />
            <span className="text-xs font-normal text-muted-foreground">
              When the diagnosis contains one of these, the consult screen
              suggests this leaflet.
            </span>
          </label>
          {form.bodyEn.trim() ? (
            <Preview
              title={form.title || "Preview"}
              titleHi={form.titleHi || null}
              en={form.bodyEn}
              hi={form.bodyHi || null}
            />
          ) : null}
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="uv-btn-primary h-10 px-4 text-sm"
            >
              {busy ? "Saving…" : "Save leaflet"}
            </button>
            <button
              type="button"
              onClick={() => setForm(null)}
              className="uv-btn-ghost h-10 px-4 text-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setForm({ ...EMPTY })}
          className="uv-btn-primary h-10 w-fit px-4 text-sm"
        >
          <Plus className="size-4" aria-hidden /> Write a leaflet
        </button>
      )}

      <section className="flex flex-col gap-2" aria-labelledby="mine-h">
        <h2 id="mine-h" className="font-heading text-base font-medium">
          Your leaflets
        </h2>
        {data.mine.length ? (
          <DataList
            listId="doctor-handouts"
            label="Your leaflets"
            columns={MINE_COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={data.mine.map((h) => ({
              id: h.id,
              cells: {
                title: {
                  v: h.title,
                  node: (
                    <button
                      type="button"
                      className="text-left font-medium hover:text-brand"
                      onClick={() => setOpen(open === h.key ? null : h.key)}
                      aria-expanded={open === h.key}
                    >
                      {h.title}
                    </button>
                  ),
                },
                langs: { v: h.bodyHi ? "English and Hindi" : "English" },
                tags: { v: h.tags.join(", ") || null },
                uses: { v: h.uses },
                actions: { v: null, node: <span className="flex gap-1">{controls(h)}</span> },
              },
              detail: open === h.key ? <Preview title={h.title} titleHi={h.titleHi} en={h.bodyEn} hi={h.bodyHi} /> : undefined,
              card: (
                <div className="uv-panel flex flex-col gap-3 p-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
                      <BookOpenText className="size-4" aria-hidden />
                    </span>
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 flex-col text-left"
                      onClick={() => setOpen(open === h.key ? null : h.key)}
                      aria-expanded={open === h.key}
                    >
                      <span className="truncate text-sm font-medium">{h.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {h.bodyHi ? "English and Hindi" : "English"} · given {h.uses} {h.uses === 1 ? "time" : "times"}
                        {h.tags.length ? ` · ${h.tags.join(", ")}` : ""}
                      </span>
                    </button>
                    {controls(h)}
                  </div>
                  {open === h.key ? <Preview title={h.title} titleHi={h.titleHi} en={h.bodyEn} hi={h.bodyHi} /> : null}
                </div>
              ),
            }))}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            None yet. Write advice you give often, in your own words, and give
            it in one tap at the next visit.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="builtin-h">
        <h2
          id="builtin-h"
          className="inline-flex items-center gap-2 font-heading text-base font-medium"
        >
          <Languages className="size-4 text-hue-teal" aria-hidden /> Built-in,
          in English and Hindi
        </h2>
        <DataList
          listId="doctor-handouts-built-in"
          label="Built-in leaflets"
          columns={BUILTIN_COLUMNS}
          cardsClassName="grid items-start gap-2 md:grid-cols-2"
          rows={data.builtins.map((h) => ({
            id: h.key,
            cells: {
              title: {
                v: h.title,
                node: (
                  <button
                    type="button"
                    className="text-left font-medium hover:text-brand"
                    onClick={() => setOpen(open === h.key ? null : h.key)}
                    aria-expanded={open === h.key}
                  >
                    {h.title}
                  </button>
                ),
              },
              hindi: { v: h.titleHi, node: <span lang="hi">{h.titleHi}</span> },
              tags: { v: h.tags.join(", ") || null },
            },
            detail: open === h.key ? <Preview title={h.title} titleHi={h.titleHi} en={h.bodyEn} hi={h.bodyHi} /> : undefined,
            card: (
              <div className="uv-panel flex flex-col gap-3 p-3">
                <button
                  type="button"
                  className="flex items-center gap-3 text-left"
                  onClick={() => setOpen(open === h.key ? null : h.key)}
                  aria-expanded={open === h.key}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hue-teal-soft text-hue-teal">
                    <BookOpenText className="size-4" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{h.title}</span>
                    <span className="truncate text-xs text-muted-foreground" lang="hi">
                      {h.titleHi}
                    </span>
                  </span>
                  <ChevronDown
                    className={`size-4 shrink-0 text-muted-foreground transition-transform ${open === h.key ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                </button>
                {open === h.key ? <Preview title={h.title} titleHi={h.titleHi} en={h.bodyEn} hi={h.bodyHi} /> : null}
              </div>
            ),
          }))}
        />
      </section>
    </div>
  );
}
