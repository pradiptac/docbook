"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, CircleHelp, PencilLine, Trash2 } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";
import { cn } from "@/lib/utils";

type Labels = { confirmLabel?: string; cancelLabel?: string };
type Ask = Labels & {
  kind: "confirm" | "text" | "notice";
  message: string;
  destructive?: boolean;
  initial?: string;
  maxLength?: number;
  done: (answer: string | null) => void;
};

let current: Ask | null = null;
const listeners = new Set<() => void>();
const show = (next: Ask | null) => {
  current = next;
  listeners.forEach((l) => l());
};
const open = (ask: Omit<Ask, "done">) =>
  new Promise<string | null>((resolve) => {
    current?.done(null);
    show({ ...ask, done: resolve });
  });

/** In place of `window.confirm`: `if (!(await askConfirm("Remove this?"))) return;` */
export const askConfirm = async (message: string, opts: Labels & { destructive?: boolean } = {}) =>
  (await open({ kind: "confirm", message, ...opts })) !== null;

/** In place of `window.prompt`. Null when the person cancels. */
export const askText = (message: string, opts: Labels & { initial?: string; maxLength?: number } = {}) =>
  open({ kind: "text", message, ...opts });

/** In place of `window.alert`. */
export const tell = async (message: string) => void (await open({ kind: "notice", message }));

/** "Remove this? It can't be undone." → a heading and the line under it. */
function split(message: string): [string, string | null] {
  const at = message.search(/[?？]\s/);
  return at < 0 ? [message, null] : [message.slice(0, at + 1), message.slice(at + 1).trim() || null];
}

/** Shows the question asked by askConfirm, askText or tell. Mounted once, in the root layout. */
export function AskHost() {
  const ask = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => null,
  );
  return ask ? <AskDialog key={ask.message} ask={ask} /> : null;
}

function AskDialog({ ask }: { ask: Ask }) {
  const t = useT();
  const id = useId();
  const [text, setText] = useState(ask.initial ?? "");
  const settle = (answer: string | null) => {
    if (current === ask) show(null);
    ask.done(answer);
  };
  const ref = useDialogKeys<HTMLFormElement>(true, () => settle(null));

  // Before any dialog underneath hears it, so Escape closes only this one.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      if (current === ask) show(null);
      ask.done(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [ask]);

  const [title, detail] = split(ask.message);
  const Icon = ask.kind === "text" ? PencilLine : ask.kind === "notice" ? CircleAlert : ask.destructive ? Trash2 : CircleHelp;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] grid place-items-end bg-foreground/25 backdrop-blur-[2px] sm:place-items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) settle(null);
      }}
    >
      <form
        ref={ref}
        role={ask.kind === "notice" ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby={id}
        aria-describedby={detail ? `${id}-d` : undefined}
        className="db-pop-in flex w-full max-w-sm flex-col gap-4 rounded-t-2xl border border-border bg-card p-5 text-card-foreground shadow-high sm:rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          settle(text);
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              ask.destructive ? "bg-destructive/10 text-destructive" : "bg-hue-sky-soft text-hue-sky",
            )}
          >
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1 self-center">
            <h2 id={id} className="font-heading text-base font-semibold wrap-anywhere">
              {title}
            </h2>
            {detail ? (
              <p id={`${id}-d`} className="text-sm whitespace-pre-line text-muted-foreground">
                {detail}
              </p>
            ) : null}
          </div>
        </div>
        {ask.kind === "text" ? (
          <input
            className="uv-input h-10 w-full"
            aria-labelledby={id}
            value={text}
            maxLength={ask.maxLength ?? 500}
            onChange={(e) => setText(e.target.value)}
          />
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {ask.kind === "notice" ? null : (
            <button type="button" className="uv-btn-ghost h-10 px-4" onClick={() => settle(null)}>
              {ask.cancelLabel ?? t("common.cancel")}
            </button>
          )}
          <button
            type="submit"
            disabled={ask.kind === "text" && !text.trim()}
            className={cn(ask.destructive ? "uv-btn-danger" : "uv-btn-primary", "h-10 px-4")}
          >
            {ask.confirmLabel ?? t("common.continue")}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
