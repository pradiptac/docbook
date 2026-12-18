"use client";

import { useEffect, useId, useRef } from "react";

type SummernoteEditorProps = {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  height?: number;
  placeholder?: string;
};

type SummernoteJq = {
  summernote: (commandOrOptions?: string | Record<string, unknown>, ...args: unknown[]) => unknown;
};

type JqStatic = ((el: HTMLElement) => SummernoteJq) & {
  default?: JqStatic;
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
}: SummernoteEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const onChangeRef = useRef(onChange);
  const readyRef = useRef(false);
  const id = useId().replace(/:/g, "");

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
          ["insert", ["link", "hr"]],
          ["view", ["fullscreen", "codeview"]],
        ],
        callbacks: {
          onChange(contents: string) {
            onChangeRef.current(contents);
          },
        },
      });
      $el.summernote("code", value || "");
      if (disabled) $el.summernote("disable");
      readyRef.current = true;
    }

    void boot();

    return () => {
      cancelled = true;
      readyRef.current = false;
      const $ = window.jQuery;
      if ($ && textareaRef.current) {
        try {
          $(textareaRef.current).summernote("destroy");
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
    </div>
  );
}
