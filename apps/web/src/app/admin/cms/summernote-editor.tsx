"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ImageCropUpload,
  type CropUploadControl,
} from "@/components/media/image-crop-upload";

type ImageSize = "100" | "75" | "50" | "33";
type ImageAlign = "center" | "left" | "right";

const IMAGE_PRESETS = [
  { id: "free", label: "Free", aspect: null },
  { id: "16:9", label: "16:9", aspect: 16 / 9 },
  { id: "4:3", label: "4:3", aspect: 4 / 3 },
  { id: "1:1", label: "1:1", aspect: 1 },
  { id: "3:1", label: "Banner 3:1", aspect: 3 },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Markup for an inserted image: sized, aligned, lazy, with fixed ratio to avoid layout shift. */
export function cmsImageHtml(input: {
  url: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  size: ImageSize;
  align: ImageAlign;
}): string {
  const float =
    input.align === "center"
      ? "display:block;margin:1.25rem auto;"
      : `float:${input.align};margin:0.25rem ${input.align === "left" ? "1.25rem 0.75rem 0" : "0 0.75rem 1.25rem"};`;
  const img = `<img src="${escapeHtml(input.url)}" alt="${escapeHtml(input.alt)}" width="${input.width}" height="${input.height}" loading="lazy" decoding="async" style="width:100%;height:auto;border-radius:12px;">`;
  const box = `width:${input.size}%;max-width:100%;${float}`;
  if (input.caption.trim()) {
    return `<figure style="${box}">${img}<figcaption style="margin-top:0.5rem;font-size:0.875rem;color:#6b7280;text-align:center;">${escapeHtml(input.caption.trim())}</figcaption></figure><p><br></p>`;
  }
  return `<p style="${box}">${img}</p><p><br></p>`;
}

type SummernoteEditorProps = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  height?: number;
  placeholder?: string;
  /** Image upload endpoint (multipart `file`); doctors use the article image route. */
  uploadUrl?: string;
};

type SummernoteJq = {
  summernote: (commandOrOptions?: string | Record<string, unknown>, ...args: unknown[]) => unknown;
};

type SummernoteUi = {
  button: (opts: Record<string, unknown>) => { render: () => unknown };
};

type JqStatic = ((el: HTMLElement) => SummernoteJq) & {
  default?: JqStatic;
  summernote?: { ui: SummernoteUi };
};

declare global {
  interface Window {
    jQuery?: JqStatic;
    $?: JqStatic;
  }
}

/**
 * Client-only Summernote WYSIWYG. Loads jQuery + Summernote on the client and
 * keeps a controlled HTML string in sync with the parent form.
 */
export function SummernoteEditor({
  value,
  onChange,
  disabled = false,
  height = 280,
  placeholder = "Write page content…",
  uploadUrl = "/api/v1/admin/cms/images",
}: SummernoteEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const onChangeRef = useRef(onChange);
  const readyRef = useRef(false);
  const id = useId().replace(/:/g, "");
  const cropRef = useRef<CropUploadControl | null>(null);
  const [alt, setAlt] = useState("");
  const [decorative, setDecorative] = useState(false);
  const [caption, setCaption] = useState("");
  const [size, setSize] = useState<ImageSize>("100");
  const [align, setAlign] = useState<ImageAlign>("center");
  const [imageError, setImageError] = useState<string | null>(null);

  function startImage(file?: File) {
    const $ = window.jQuery;
    if ($ && textareaRef.current) {
      $(textareaRef.current).summernote("editor.saveRange");
    }
    setAlt("");
    setDecorative(false);
    setCaption("");
    setSize("100");
    setAlign("center");
    setImageError(null);
    if (file) cropRef.current?.openFile(file);
    else cropRef.current?.pick();
  }
  const startImageRef = useRef(startImage);
  useEffect(() => {
    startImageRef.current = startImage;
  });

  async function insertCropped(blob: Blob, fileName: string) {
    if (!decorative && !alt.trim()) {
      throw new Error("Describe the image for screen readers, or tick “Decorative”.");
    }
    const form = new FormData();
    form.append("file", blob, fileName);
    const res = await fetch(uploadUrl, { method: "POST", body: form });
    const json = (await res.json().catch(() => ({}))) as {
      url?: string;
      width?: number;
      height?: number;
      message?: string;
    };
    if (!res.ok || !json.url) throw new Error(json.message ?? "Upload failed.");
    const $ = window.jQuery;
    const el = textareaRef.current;
    if (!$ || !el) return;
    const html = cmsImageHtml({
      url: json.url,
      width: json.width ?? 0,
      height: json.height ?? 0,
      alt: decorative ? "" : alt.trim(),
      caption,
      size,
      align,
    });
    $(el).summernote("editor.restoreRange");
    $(el).summernote("editor.focus");
    $(el).summernote("editor.pasteHTML", html);
    onChangeRef.current(String($(el).summernote("code") ?? ""));
  }

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let cancelled = false;
    const el = textareaRef.current;
    if (!el || typeof window === "undefined") return;

    async function boot() {
      if (!document.getElementById("summernote-css")) {
        const link = document.createElement("link");
        link.id = "summernote-css";
        link.rel = "stylesheet";
        link.href = "/vendor/summernote/summernote-lite.min.css";
        document.head.appendChild(link);
      }

      const jqueryMod = (await import("jquery")) as unknown as {
        default?: JqStatic;
      } & JqStatic;
      const $ = (jqueryMod.default ?? jqueryMod) as JqStatic;
      window.jQuery = $;
      window.$ = $;

      await import("summernote/dist/summernote-lite.min.js");
      if (cancelled || !textareaRef.current) return;

      const $el = $(textareaRef.current);
      $el.summernote({
        height,
        placeholder,
        disableDragAndDrop: true,
        toolbar: [
          ["style", ["style"]],
          ["font", ["bold", "italic", "underline", "clear"]],
          ["para", ["ul", "ol", "paragraph"]],
          ["insert", ["link", "cropImage", "hr"]],
          ["view", ["fullscreen", "codeview"]],
        ],
        buttons: {
          cropImage: (context: {
            ui?: SummernoteUi;
            options?: { container?: unknown };
          }) => {
            const ui = context.ui ?? $.summernote?.ui;
            if (!ui) return null;
            return ui
              .button({
                contents: '<i class="note-icon-picture"></i>',
                tooltip: "Insert image (crop & upload)",
                container: context.options?.container ?? "body",
                click: () => startImageRef.current(),
              })
              .render();
          },
        },
        popover: {
          image: [
            ["image", ["resizeFull", "resizeHalf", "resizeQuarter", "resizeNone"]],
            ["float", ["floatLeft", "floatRight", "floatNone"]],
            ["remove", ["removeMedia"]],
          ],
        },
        callbacks: {
          onChange(contents: string) {
            onChangeRef.current(contents);
          },
          // Pasted images go through the cropper and our upload, never inline base64.
          onImageUpload(files: FileList) {
            const file = files?.[0];
            if (file) startImageRef.current(file);
          },
        },
      });
      $el.summernote("code", value || "");
      if (disabled) $el.summernote("disable");
      readyRef.current = true;
    }

    void boot();
    const textarea = textareaRef.current;

    return () => {
      cancelled = true;
      readyRef.current = false;
      const $ = window.jQuery;
      if ($ && textarea) {
        try {
          $(textarea).summernote("destroy");
        } catch {
          /* ignore teardown races */
        }
      }
    };
    // Mount once; value/disabled synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, placeholder]);

  useEffect(() => {
    const $ = window.jQuery;
    const el = textareaRef.current;
    if (!readyRef.current || !$ || !el) return;
    const current = String($(el).summernote("code") ?? "");
    if ((value || "") !== (current || "")) {
      $(el).summernote("code", value || "");
    }
  }, [value]);

  useEffect(() => {
    const $ = window.jQuery;
    const el = textareaRef.current;
    if (!readyRef.current || !$ || !el) return;
    $(el).summernote(disabled ? "disable" : "enable");
  }, [disabled]);

  return (
    <div className="summernote-host [&_.note-editor]:rounded-[10px] [&_.note-editor]:border [&_.note-editor]:border-border [&_.note-toolbar]:bg-muted/40">
      <textarea
        ref={textareaRef}
        id={`summernote-${id}`}
        defaultValue={value}
        className="sr-only"
        aria-label="Rich text content"
        readOnly
      />
      <ImageCropUpload
        label="image"
        hideTrigger
        controlRef={cropRef}
        aspectPresets={IMAGE_PRESETS}
        defaultAspectId="free"
        applyLabel="Insert image"
        onCropped={insertCropped}
        extraFields={
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <label className="flex flex-col gap-1 sm:col-span-2">
              Image description (alt text)
              <input
                className="uv-field"
                value={alt}
                disabled={decorative}
                maxLength={200}
                placeholder="e.g. Doctor talking with a patient at the front desk"
                onChange={(e) => setAlt(e.target.value)}
              />
            </label>
            <label className="flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                checked={decorative}
                onChange={(e) => setDecorative(e.target.checked)}
              />
              Decorative only (screen readers skip it)
            </label>
            <label className="flex flex-col gap-1">
              Size
              <select className="uv-field" value={size} onChange={(e) => setSize(e.target.value as ImageSize)}>
                <option value="100">Full width</option>
                <option value="75">Large (75%)</option>
                <option value="50">Medium (50%)</option>
                <option value="33">Small (33%)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              Position
              <select className="uv-field" value={align} onChange={(e) => setAlign(e.target.value as ImageAlign)}>
                <option value="center">Centred</option>
                <option value="left">Left, text wraps</option>
                <option value="right">Right, text wraps</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              Caption (optional)
              <input
                className="uv-field"
                value={caption}
                maxLength={200}
                onChange={(e) => setCaption(e.target.value)}
              />
            </label>
            {imageError ? <p className="text-destructive sm:col-span-2">{imageError}</p> : null}
          </div>
        }
      />
    </div>
  );
}
