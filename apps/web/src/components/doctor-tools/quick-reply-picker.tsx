"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Settings2, Zap } from "lucide-react";

type Reply = { id: string | null; title: string; body: string };

/** Fills {patient} and {doctor}, the same way the server does. */
function fill(body: string, patient?: string | null, doctor?: string | null) {
  const first = (patient ?? "").trim().split(/\s+/)[0] || "there";
  return body
    .replace(/\{patient\}/g, first)
    .replace(/\{doctor\}/g, (doctor ?? "").trim() || "your doctor");
}

/**
 * A "Quick reply" button beside a doctor's message box. Picking a reply puts
 * it in the box with the patient's name filled in; the doctor can still edit
 * it before sending.
 */
export function QuickReplyPicker({
  patientName,
  doctorName,
  onPick,
  size = "sm",
}: {
  size?: "sm" | "md";
  patientName?: string | null;
  doctorName?: string | null;
  onPick: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Reply[] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || items) return;
    let live = true;
    fetch("/api/v1/doctors/me/quick-replies", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { replies: Reply[]; starters: Reply[] } | null) => {
        if (!live || !d) return;
        setItems([
          ...d.replies,
          ...d.starters.map((s) => ({ ...s, id: null })),
        ]);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [open, items]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !box.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  function pick(r: Reply) {
    onPick(fill(r.body, patientName, doctorName));
    setOpen(false);
    if (r.id)
      void fetch(`/api/v1/doctors/me/quick-replies/${r.id}/use`, {
        method: "POST",
      }).catch(() => {});
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Quick reply"
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-hue-amber-soft font-medium text-foreground transition-colors hover:bg-hue-amber-soft/70 ${
          size === "md" ? "h-10 px-3 text-sm" : "h-8 px-2.5 text-xs"
        }`}
      >
        <Zap className="size-4 text-hue-amber" aria-hidden />
        <span className={size === "md" ? "max-sm:sr-only" : ""}>
          Quick reply
        </span>
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute bottom-full left-0 z-30 mb-2 flex max-h-80 w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-lg"
        >
          <div className="flex-1 overflow-y-auto p-1">
            {items === null ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Loading…
              </p>
            ) : items.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                No saved replies yet.
              </p>
            ) : (
              items.map((r) => (
                <button
                  key={r.id ?? `starter-${r.title}`}
                  type="button"
                  role="menuitem"
                  onClick={() => pick(r)}
                  className="flex w-full flex-col items-start gap-0.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted"
                >
                  <span className="text-sm font-medium">{r.title}</span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">
                    {fill(r.body, patientName, doctorName)}
                  </span>
                </button>
              ))
            )}
          </div>
          <Link
            href="/doctor/quick-replies"
            className="flex items-center gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Settings2 className="size-3.5" aria-hidden />
            Edit my replies
          </Link>
        </div>
      ) : null}
    </div>
  );
}
