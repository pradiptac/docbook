"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  ImagePlus,
  Images,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Locale } from "@docbook/i18n";
import { t as translate } from "@docbook/i18n";
import {
  fieldDefault,
  newId,
  type CmsImageValue,
  type CmsLinkValue,
  type FieldDef,
  type LocalizedText,
} from "@docbook/business-logic/page-builder";
import { ImageCropUpload, type CropUploadControl } from "@/components/media/image-crop-upload";
import { cn } from "@/lib/utils";
import { MediaPickerDialog, type MediaItem } from "../media-library";

const SummernoteEditor = dynamic(
  () => import("@/app/admin/cms/summernote-editor").then((m) => m.SummernoteEditor),
  { ssr: false, loading: () => <div className="h-48 animate-pulse rounded-lg bg-neutral-100" /> },
);

export const inputCls =
  "w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 shadow-xs outline-none transition placeholder:text-neutral-400 focus:border-teal-600 focus:ring-3 focus:ring-teal-600/15";

export function FieldLabel({ children, htmlFor, hint }: { children: ReactNode; htmlFor?: string; hint?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-neutral-800">
        {children}
      </label>
      {hint ? <span className="text-[11px] text-neutral-500">{hint}</span> : null}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ value: T; label: ReactNode; title?: string }>;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-lg bg-neutral-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition",
            value === o.value ? "bg-white text-neutral-950 shadow-sm" : "text-neutral-600 hover:text-neutral-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-1.5 text-left text-[13px] text-neutral-800"
    >
      <span>{label}</span>
      <span className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", checked ? "bg-teal-600" : "bg-neutral-300")}>
        <span className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform", checked ? "translate-x-4.5" : "translate-x-0.5")} />
      </span>
    </button>
  );
}

type EditCtx = { locale: Locale };

function asLocalized(v: unknown): LocalizedText {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as LocalizedText) : {};
}

function LocalizedInput({
  def,
  value,
  onChange,
  ctx,
  multiline,
  id,
}: {
  def: Extract<FieldDef, { kind: "text" | "textarea" }>;
  value: unknown;
  onChange: (v: unknown) => void;
  ctx: EditCtx;
  multiline?: boolean;
  id: string;
}) {
  const localized = def.localized !== false && typeof value !== "string";
  const loc = localized ? asLocalized(value) : null;
  const current = localized ? (loc![ctx.locale] ?? "") : typeof value === "string" ? value : "";
  const englishHint = localized && ctx.locale !== "en" ? loc!.en : undefined;
  const fallback = def.fallbackKey ? translate(ctx.locale, def.fallbackKey, { brand: "DoctorX" }).replace(/\*\*/g, "") : undefined;
  const placeholder = englishHint || fallback || def.placeholder || "";
  const set = (text: string) => {
    if (!localized) return onChange(text);
    const next = { ...loc! };
    if (text) next[ctx.locale] = text;
    else delete next[ctx.locale];
    onChange(next);
  };
  const common = {
    id,
    value: current,
    maxLength: def.max,
    placeholder,
    onChange: (e: { target: { value: string } }) => set(e.target.value),
    className: inputCls,
  };
  return (
    <div>
      <FieldLabel
        htmlFor={id}
        hint={
          localized ? (
            <span className="inline-flex items-center gap-1">
              {ctx.locale.toUpperCase()}
              {def.max ? ` · ${current.length}/${def.max}` : null}
            </span>
          ) : def.max ? (
            `${current.length}/${def.max}`
          ) : undefined
        }
      >
        {def.label}
      </FieldLabel>
      {multiline ? <textarea rows={3} {...common} /> : <input type="text" {...common} />}
      {def.help ? <p className="mt-1 text-[11px] text-neutral-500">{def.help}</p> : null}
      {!current && fallback ? (
        <p className="mt-1 text-[11px] text-neutral-500">Empty uses the built-in, translated text.</p>
      ) : null}
    </div>
  );
}

async function uploadImage(blob: Blob, fileName: string, meta: { alt?: string; folder?: string } = {}): Promise<{ url: string; width: number; height: number }> {
  const form = new FormData();
  form.append("file", blob, fileName);
  if (meta.alt) form.append("alt", meta.alt);
  if (meta.folder) form.append("folder", meta.folder);
  const res = await fetch("/api/v1/admin/cms/images", { method: "POST", body: form });
  const json = (await res.json().catch(() => ({}))) as { url?: string; width?: number; height?: number; message?: string };
  if (!res.ok || !json.url) throw new Error(json.message ?? "Upload failed.");
  return { url: json.url, width: json.width ?? 0, height: json.height ?? 0 };
}

export function ImageField({
  def,
  value,
  onChange,
}: {
  def: Extract<FieldDef, { kind: "image" }>;
  value: unknown;
  onChange: (v: CmsImageValue | null) => void;
}) {
  const img = value && typeof value === "object" && "url" in (value as object) ? (value as CmsImageValue) : null;
  const control = useRef<CropUploadControl | null>(null);
  const [alt, setAlt] = useState("");
  const [folder, setFolder] = useState("General");
  const [library, setLibrary] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const altId = useId();
  const folderId = useId();
  const fromLibrary = (m: MediaItem) => {
    onChange({ url: m.url, width: m.width, height: m.height, alt: m.alt || img?.alt || "", focalX: 50, focalY: 50 });
    setLibrary(false);
  };
  const presets =
    def.aspect === null || def.aspect === undefined
      ? undefined
      : [
          { id: "fixed", label: def.aspect === 1 ? "1:1" : def.aspect > 1.7 ? "16:9" : "4:3", aspect: def.aspect },
          { id: "free", label: "Free", aspect: null },
        ];
  return (
    <div>
      <FieldLabel>{def.label}</FieldLabel>
      {img ? (
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <div
            className="relative aspect-video cursor-crosshair bg-neutral-100"
            title="Click to set the focus point used when the image is cropped by the layout"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onChange({
                ...img,
                focalX: Math.round(((e.clientX - r.left) / r.width) * 100),
                focalY: Math.round(((e.clientY - r.top) / r.height) * 100),
              });
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt="" className="size-full object-contain" />
            <span
              className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-teal-600/80 shadow"
              style={{ left: `${img.focalX ?? 50}%`, top: `${img.focalY ?? 50}%` }}
            />
          </div>
          <div className="flex flex-col gap-2 p-2.5">
            <input
              className={inputCls}
              value={img.alt}
              placeholder="Describe the image for screen readers"
              aria-label="Alt text"
              maxLength={200}
              onChange={(e) => onChange({ ...img, alt: e.target.value })}
            />
            {!img.alt.trim() ? <p className="text-[11px] text-amber-700">Add alt text, or the page checks will flag it.</p> : null}
            <div className="flex gap-2">
              <button type="button" className="flex-1 rounded-lg border border-neutral-200 py-1.5 text-xs font-medium hover:bg-neutral-50" onClick={() => control.current?.pick()}>
                Replace
              </button>
              <button type="button" className="flex-1 rounded-lg border border-neutral-200 py-1.5 text-xs font-medium hover:bg-neutral-50" onClick={() => setLibrary(true)}>
                Library
              </button>
              <button type="button" className="rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive-soft" onClick={() => onChange(null)}>
                Remove
              </button>
            </div>
            <p className="text-[11px] text-neutral-500">Click the picture to set its focus point.</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => control.current?.pick()}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50 py-6 text-xs font-medium text-neutral-600 transition hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-800"
          >
            {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
            {busy ? "Uploading…" : "Upload and crop an image"}
          </button>
          <button type="button" onClick={() => setLibrary(true)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50">
            <Images className="size-3.5" aria-hidden /> Choose from library
          </button>
        </div>
      )}
      {library ? <MediaPickerDialog onClose={() => setLibrary(false)} onPick={fromLibrary} /> : null}
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
      <ImageCropUpload
        label={def.label}
        hideTrigger
        controlRef={control}
        aspectPresets={presets}
        defaultAspectId={presets ? "fixed" : undefined}
        applyLabel="Crop and use"
        extraFields={
          <div>
            <FieldLabel htmlFor={altId}>Alt text</FieldLabel>
            <input id={altId} className={inputCls} value={alt} maxLength={200} placeholder="e.g. Doctor talking with a patient" onChange={(e) => setAlt(e.target.value)} />
            <div className="mt-3">
              <FieldLabel htmlFor={folderId}>Library folder</FieldLabel>
              <input id={folderId} className={inputCls} value={folder} maxLength={40} placeholder="General" onChange={(e) => setFolder(e.target.value)} />
            </div>
          </div>
        }
        onCropped={async (blob, name) => {
          setError(null);
          setBusy(true);
          try {
            const up = await uploadImage(blob, name, { alt: alt.trim(), folder: folder.trim() });
            onChange({ url: up.url, width: up.width, height: up.height, alt: alt.trim(), focalX: 50, focalY: 50 });
            setAlt("");
          } catch (e) {
            setError(e instanceof Error ? e.message : "Upload failed.");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function LinkField({ def, value, onChange, ctx }: { def: Extract<FieldDef, { kind: "link" }>; value: unknown; onChange: (v: CmsLinkValue | null) => void; ctx: EditCtx }) {
  const l = (value && typeof value === "object" ? value : { label: {}, href: "" }) as CmsLinkValue;
  const id = useId();
  const fallback = def.fallbackKey ? translate(ctx.locale, def.fallbackKey) : undefined;
  return (
    <fieldset className="rounded-xl border border-neutral-200 p-2.5">
      <legend className="px-1 text-[13px] font-medium text-neutral-800">{def.label}</legend>
      <div className="flex flex-col gap-2">
        <input
          id={id}
          className={inputCls}
          placeholder={(ctx.locale !== "en" ? l.label?.en : undefined) || fallback || "Button text"}
          aria-label={`${def.label} text (${ctx.locale})`}
          value={l.label?.[ctx.locale] ?? ""}
          maxLength={60}
          onChange={(e) => {
            const label = { ...(l.label ?? {}) };
            if (e.target.value) label[ctx.locale] = e.target.value;
            else delete label[ctx.locale];
            onChange({ label, href: l.href ?? "" });
          }}
        />
        <input
          className={inputCls}
          placeholder="/search or https://…"
          aria-label={`${def.label} link`}
          value={l.href ?? ""}
          maxLength={500}
          onChange={(e) => onChange({ label: l.label ?? {}, href: e.target.value })}
        />
      </div>
    </fieldset>
  );
}

type Option = { value: string; label: string; hint?: string | null };

export function DataPicker({ def, value, onChange }: { def: Extract<FieldDef, { kind: "data" }>; value: unknown; onChange: (v: string[] | string) => void }) {
  const selected = Array.isArray(value) ? (value as string[]) : typeof value === "string" && value ? [value] : [];
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<Option[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const id = useId();
  const selectedKey = selected.join(",");

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const url = `/api/v1/admin/cms/builder/data-options?source=${def.source}&q=${encodeURIComponent(q)}&values=${encodeURIComponent(selectedKey)}`;
        const res = await fetch(url, { signal: ctrl.signal });
        const json = (await res.json()) as { options?: Option[] };
        const opts = json.options ?? [];
        setOptions(opts);
        setLabels((prev) => ({ ...prev, ...Object.fromEntries(opts.map((o) => [o.value, o.label])) }));
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [q, def.source, selectedKey]);

  const choose = (v: string) => {
    if (def.multiple) {
      onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
    } else {
      onChange(v);
      setOpen(false);
    }
  };

  return (
    <div>
      <FieldLabel htmlFor={id}>{def.label}</FieldLabel>
      {selected.length ? (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {selected.map((v) => (
            <li key={v} className="inline-flex items-center gap-1 rounded-full bg-teal-50 py-0.5 pl-2.5 pr-1 text-xs font-medium text-teal-900 ring-1 ring-teal-600/15">
              {labels[v] ?? v}
              <button type="button" aria-label={`Remove ${labels[v] ?? v}`} className="rounded-full p-0.5 hover:bg-teal-100" onClick={() => onChange(def.multiple ? selected.filter((x) => x !== v) : "")}>
                <X className="size-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-neutral-400" aria-hidden />
        <input
          id={id}
          className={cn(inputCls, "pl-8")}
          placeholder={`Search ${def.source === "city" ? "cities" : `${def.source}s`}…`}
          value={q}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
        />
        {loading ? <Loader2 className="absolute right-2.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-neutral-400" aria-hidden /> : null}
        {open ? (
          <ul id={`${id}-list`} role="listbox" className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-neutral-200 bg-white p-1 shadow-lg">
            {options.length === 0 ? <li className="px-2 py-2 text-xs text-neutral-500">{loading ? "Searching…" : "No matches"}</li> : null}
            {options.map((o) => (
              <li key={o.value} role="option" aria-selected={selected.includes(o.value)}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(o.value)}
                  className={cn("flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-neutral-50", selected.includes(o.value) && "bg-teal-50")}
                >
                  <span className="truncate">{o.label}</span>
                  {o.hint ? <span className="shrink-0 text-[11px] text-neutral-500">{o.hint}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function itemTitle(item: Record<string, unknown>, def: Extract<FieldDef, { kind: "list" }>, locale: Locale): string {
  const v = item[def.titleKey];
  const field = def.fields.find((f) => f.key === def.titleKey);
  if (field?.kind === "select") return field.options.find((o) => o.value === v)?.label ?? "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  const l = asLocalized(v);
  return (l[locale] || l.en || "").replace(/\*/g, "");
}

function ListField({ def, value, onChange, ctx }: { def: Extract<FieldDef, { kind: "list" }>; value: unknown; onChange: (v: Array<Record<string, unknown>>) => void; ctx: EditCtx }) {
  const list = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
  const [openId, setOpenId] = useState<string | null>(null);
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  const add = () => {
    const item: Record<string, unknown> = { _id: newId("i") };
    for (const f of def.fields) item[f.key] = fieldDefault(f);
    onChange([...list, item]);
    setOpenId(item._id as string);
  };
  return (
    <div>
      <FieldLabel hint={`${list.length}/${def.max}`}>{def.label}</FieldLabel>
      {def.help ? <p className="mb-1.5 text-[11px] text-neutral-500">{def.help}</p> : null}
      <ul className="flex flex-col gap-1.5">
        {list.map((item, i) => {
          const id = (item._id as string) ?? String(i);
          const open = openId === id;
          const title = itemTitle(item, def, ctx.locale) || `${def.itemLabel} ${i + 1}`;
          return (
            <li key={id} className={cn("rounded-xl border bg-white", open ? "border-teal-500/50 shadow-sm" : "border-neutral-200")}>
              <div className="flex items-center gap-1 p-1.5">
                <button type="button" className="min-w-0 flex-1 truncate rounded-md px-1.5 py-1 text-left text-[13px] font-medium text-neutral-800 hover:bg-neutral-50" onClick={() => setOpenId(open ? null : id)} aria-expanded={open}>
                  {title}
                </button>
                <button type="button" aria-label="Move up" className="rounded p-1 text-neutral-500 hover:bg-neutral-100 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ChevronUp className="size-3.5" aria-hidden />
                </button>
                <button type="button" aria-label="Move down" className="rounded p-1 text-neutral-500 hover:bg-neutral-100 disabled:opacity-30" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                  <ChevronDown className="size-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Duplicate"
                  className="rounded p-1 text-neutral-500 hover:bg-neutral-100 disabled:opacity-30"
                  disabled={list.length >= def.max}
                  onClick={() => {
                    const copy = { ...structuredClone(item), _id: newId("i") };
                    onChange([...list.slice(0, i + 1), copy, ...list.slice(i + 1)]);
                  }}
                >
                  <Copy className="size-3.5" aria-hidden />
                </button>
                <button type="button" aria-label="Delete" className="rounded p-1 text-neutral-500 hover:bg-destructive-soft hover:text-destructive" onClick={() => onChange(list.filter((_, k) => k !== i))}>
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
              {open ? (
                <div className="flex flex-col gap-3 border-t border-neutral-100 p-3">
                  {def.fields.map((f) => (
                    <FieldEditor key={f.key} def={f} value={item[f.key]} ctx={ctx} onChange={(v) => onChange(list.map((x, k) => (k === i ? { ...x, [f.key]: v } : x)))} />
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={add}
        disabled={list.length >= def.max}
        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-neutral-300 py-2 text-xs font-medium text-neutral-700 hover:border-teal-500 hover:text-teal-800 disabled:opacity-40"
      >
        <Plus className="size-3.5" aria-hidden /> Add {def.itemLabel.toLowerCase()}
      </button>
    </div>
  );
}

function RichTextField({ def, value, onChange, ctx }: { def: Extract<FieldDef, { kind: "richtext" }>; value: unknown; onChange: (v: unknown) => void; ctx: EditCtx }) {
  const loc = asLocalized(value);
  const html = loc[ctx.locale] ?? "";
  return (
    <div>
      <FieldLabel hint={ctx.locale.toUpperCase()}>{def.label}</FieldLabel>
      {ctx.locale !== "en" && !html && loc.en ? (
        <p className="mb-1.5 text-[11px] text-neutral-500">Empty shows the English text. Type here to translate.</p>
      ) : null}
      <SummernoteEditor
        key={ctx.locale}
        value={html}
        height={220}
        onChange={(next) => {
          const n = { ...loc };
          if (next && next !== "<p><br></p>") n[ctx.locale] = next;
          else delete n[ctx.locale];
          onChange(n);
        }}
      />
    </div>
  );
}

/** Editor for one field definition. */
export function FieldEditor({ def, value, onChange, ctx }: { def: FieldDef; value: unknown; onChange: (v: unknown) => void; ctx: EditCtx }) {
  const id = useId();
  switch (def.kind) {
    case "text":
      return <LocalizedInput def={def} value={value} onChange={onChange} ctx={ctx} id={id} />;
    case "textarea":
      return <LocalizedInput def={def} value={value} onChange={onChange} ctx={ctx} id={id} multiline />;
    case "richtext":
      return <RichTextField def={def} value={value} onChange={onChange} ctx={ctx} />;
    case "select":
      return (
        <div>
          <FieldLabel htmlFor={id}>{def.label}</FieldLabel>
          <select id={id} className={inputCls} value={typeof value === "string" ? value : def.default} onChange={(e) => onChange(e.target.value)}>
            {def.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      );
    case "toggle":
      return <Toggle id={id} label={def.label} checked={typeof value === "boolean" ? value : def.default} onChange={onChange} />;
    case "number":
      return (
        <div>
          <FieldLabel htmlFor={id} hint={`${def.min}–${def.max}`}>
            {def.label}
          </FieldLabel>
          <input
            id={id}
            type="number"
            className={inputCls}
            min={def.min}
            max={def.max}
            step={def.step ?? 1}
            value={typeof value === "number" ? value : def.default}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) onChange(Math.min(def.max, Math.max(def.min, n)));
            }}
          />
        </div>
      );
    case "url":
      return (
        <div>
          <FieldLabel htmlFor={id}>{def.label}</FieldLabel>
          <input id={id} className={inputCls} value={typeof value === "string" ? value : ""} placeholder={def.placeholder} maxLength={500} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case "image":
      return <ImageField def={def} value={value} onChange={onChange} />;
    case "link":
      return <LinkField def={def} value={value} onChange={onChange} ctx={ctx} />;
    case "list":
      return <ListField def={def} value={value} onChange={onChange} ctx={ctx} />;
    case "data":
      return <DataPicker def={def} value={value} onChange={onChange} />;
    default:
      return null;
  }
}
