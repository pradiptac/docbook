"use client";

import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";
import { cn } from "@/lib/utils";

export type ConfirmOptions = {
  title: ReactNode;
  description?: ReactNode;
  /** Label for the confirming action. Defaults to "Confirm". */
  confirmLabel?: string;
  /** Label for the dismissing action. Defaults to "Cancel". */
  cancelLabel?: string;
  /** Soft destructive styling; use only for deletes and other irreversible actions. */
  destructive?: boolean;
};

type Props = ConfirmOptions & {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Accessible confirmation dialog: role="dialog", aria-modal, Escape closes,
 * focus starts on Cancel, Tab stays inside and focus returns on close.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: Props) {
  const ref = useDialogKeys<HTMLDivElement>(open, onCancel);
  const titleId = useId();
  const descId = useId();

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] grid place-items-end bg-foreground/25 backdrop-blur-[2px] sm:place-items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="db-pop-in flex w-full max-w-sm flex-col gap-4 rounded-t-2xl border border-border bg-card p-5 text-card-foreground shadow-high sm:rounded-2xl"
      >
        <div className="flex flex-col gap-1.5">
          <h2 id={titleId} className="font-heading text-base font-semibold">
            {title}
          </h2>
          {description ? (
            <p id={descId} className="text-sm text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="uv-btn-ghost h-10 px-4" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={cn(destructive ? "uv-btn-danger" : "uv-btn-primary", "h-10 px-4")}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Promise-based replacement for `window.confirm`:
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   if (!(await confirm({ title: "Remove this?" }))) return;
 *   ...
 *   return <>{confirmDialog}...</>;
 */
export function useConfirm() {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions) => {
    resolver.current?.(false);
    setOpts(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpts(null);
  }, []);

  const dialog = (
    <ConfirmDialog
      {...(opts ?? { title: "" })}
      open={opts !== null}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  );

  return [confirm, dialog] as const;
}
