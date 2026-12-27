"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, X, type LucideIcon } from "lucide-react";
import { HUE_TILE, type Hue } from "@/lib/hues";

export type QuickAddItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  hue: Hue;
};

/**
 * Raised round "+" in the middle of the phone tab bar. Opens a small sheet of
 * quick actions above the bar; Escape or a click outside closes it and focus
 * returns to the button.
 */
export function TabQuickAdd({
  items,
  label,
  closeLabel,
}: {
  items: QuickAddItem[];
  label: string;
  closeLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }, []);

  // A page change closes the sheet.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    sheetRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      }
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        sheetRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      )
        return;
      close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, close]);

  return (
    <div className="uv-tab-plus-cell">
      <button
        ref={buttonRef}
        type="button"
        className="uv-tab-plus"
        aria-label={open ? closeLabel : label}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? (
          <X className="size-6" aria-hidden />
        ) : (
          <Plus className="size-6" aria-hidden />
        )}
      </button>
      <div
        ref={sheetRef}
        id={menuId}
        hidden={!open}
        className="uv-tab-sheet"
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (
            next &&
            !sheetRef.current?.contains(next) &&
            next !== buttonRef.current
          )
            close(false);
        }}
      >
        <p className="px-2 pt-1 pb-2 text-xs font-medium text-muted-foreground">
          {label}
        </p>
        <ul className="grid grid-cols-2 gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href + item.label} className="min-w-0">
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-2xl border border-card-line bg-card p-2 text-sm leading-tight font-medium text-foreground transition-colors hover:bg-foreground/5"
                >
                  <span
                    className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl ${HUE_TILE[item.hue]}`}
                  >
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
