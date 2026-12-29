"use client";

import { useT } from "@/components/i18n/locale-provider";

const STYLE: Record<string, { key: string; cls: string }> = {
  PENDING_PAYMENT: { key: "consult.statusPending", cls: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200" },
  QUEUED: { key: "consult.statusQueued", cls: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200" },
  ACTIVE: { key: "consult.statusActive", cls: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200" },
  COMPLETED: { key: "consult.statusCompleted", cls: "bg-brand-soft text-brand-ink" },
  EXPIRED: { key: "consult.statusExpired", cls: "bg-muted text-muted-foreground" },
  CANCELLED: { key: "consult.statusCancelled", cls: "bg-muted text-muted-foreground" },
};

export function ConsultStatusBadge({ status, free = false }: { status: string; /** Nothing was paid, so nothing was refunded. */ free?: boolean }) {
  const t = useT();
  const s = STYLE[status] ?? STYLE.CANCELLED!;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${s.cls}`}>
      {status === "ACTIVE" ? <span className="size-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" aria-hidden /> : null}
      {t((free && status === "EXPIRED" ? "consult.statusExpiredFree" : s.key) as Parameters<typeof t>[0])}
    </span>
  );
}
