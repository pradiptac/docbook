"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  CalendarCheck2,
  Clock3,
  HeartPulse,
  MessageSquareReply,
  Megaphone,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { useMounted } from "@/lib/hooks/use-mounted";
import { cn } from "@/lib/utils";

export type InboxItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  createdAt: string;
};

const KIND_ICON: Record<string, typeof Bell> = {
  appointment: CalendarCheck2,
  reminder: Clock3,
  follow_up: RotateCcw,
  review: MessageSquareReply,
  running_late: Clock3,
  health: HeartPulse,
  announcement: Megaphone,
};

export function InboxIcon({ kind, className }: { kind: string; className?: string }) {
  const Icon = KIND_ICON[kind] ?? Sparkles;
  return (
    <span
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand",
        className,
      )}
    >
      <Icon className="size-4" aria-hidden strokeWidth={1.8} />
    </span>
  );
}

export function timeAgo(iso: string, locale = "en-IN") {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (diff < 60) return rtf.format(0, "minute");
  if (diff < 3600) return rtf.format(-Math.round(diff / 60), "minute");
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
  if (diff < 86400 * 7) return rtf.format(-Math.round(diff / 86400), "day");
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));
}

/**
 * Relative time ("5 minutes ago") that is hydration-safe: the server and the
 * first client render show a stable IST date; the relative text appears after mount.
 */
export function TimeAgo({ iso, locale = "en-IN" }: { iso: string; locale?: string }) {
  const mounted = useMounted();
  const stable = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
  return (
    <time dateTime={iso}>
      {mounted ? timeAgo(iso, locale) : stable}
    </time>
  );
}

type InboxPayload = { items: InboxItem[]; unread: number };

async function loadInbox(): Promise<InboxPayload | null> {
  try {
    const res = await fetch("/api/v1/me/notifications?limit=8", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as InboxPayload;
  } catch {
    return null;
  }
}

/** Header bell: unread badge (polled), latest items on open. */
export function NotificationBell() {
  const t = useT();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const refreshCount = useCallback(async () => {
    const res = await fetch("/api/v1/me/notifications?count=1", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const body = (await res.json()) as { unread: number };
    setUnread(body.unread);
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void refreshCount(), 0);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshCount();
    }, 60_000);
    const onFocus = () => void refreshCount();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshCount]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void loadInbox().then((body) => {
      if (!alive) return;
      if (!body) {
        setFailed(true);
        return;
      }
      setItems(body.items);
      setUnread(body.unread);
    });
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, reloadKey]);

  function retry() {
    setFailed(false);
    setReloadKey((k) => k + 1);
  }

  async function markAll() {
    await fetch("/api/v1/me/notifications", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: "{}",
    }).catch(() => null);
    setUnread(0);
    setItems((prev) => prev?.map((i) => ({ ...i, read: true })) ?? prev);
  }

  async function openItem(item: InboxItem) {
    setOpen(false);
    if (!item.read) {
      setUnread((u) => Math.max(0, u - 1));
      void fetch("/api/v1/me/notifications", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: [item.id] }),
      }).catch(() => null);
    }
  }

  const label = t("engage.notifications");
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={unread ? `${label} (${unread})` : label}
        aria-expanded={open}
        onClick={() => {
          setFailed(false);
          setOpen((o) => !o);
        }}
        className="relative grid size-9 place-items-center rounded-[10px] text-muted-foreground transition-colors duration-150 hover:bg-foreground/[.04] hover:text-foreground"
      >
        <Bell className={cn("size-[18px]", unread ? "db-bell-ring" : "")} strokeWidth={1.8} aria-hidden />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-none text-on-brand ring-2 ring-background">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={label}
          className="db-pop-in fixed inset-x-3 top-[calc(var(--header-h,3rem)+0.5rem)] z-50 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl shadow-black/10 sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-[23rem]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <p className="font-heading text-sm font-semibold">{label}</p>
            {unread > 0 ? (
              <button type="button" onClick={() => void markAll()} className="text-xs font-medium text-brand hover:underline">
                {t("engage.markAllRead")}
              </button>
            ) : null}
          </div>
          <ul className="max-h-[min(26rem,65vh)] overflow-y-auto">
            {items === null && failed ? (
              <li className="flex flex-col items-center gap-2 px-6 py-8 text-center">
                <p className="text-sm text-muted-foreground">
                  Couldn&apos;t load notifications right now.
                </p>
                <button type="button" onClick={retry} className="uv-btn-ghost h-8 text-xs">
                  Try again
                </button>
              </li>
            ) : items === null ? (
              Array.from({ length: 3 }).map((_, i) => (
                <li key={i} className="flex gap-3 px-4 py-3">
                  <span className="size-8 animate-pulse rounded-full bg-muted" />
                  <span className="flex flex-1 flex-col gap-1.5">
                    <span className="h-3 w-3/4 animate-pulse rounded bg-muted" />
                    <span className="h-3 w-1/2 animate-pulse rounded bg-muted" />
                  </span>
                </li>
              ))
            ) : items.length === 0 ? (
              <li className="flex flex-col items-center gap-1 px-6 py-8 text-center">
                <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand">
                  <Bell className="size-5" aria-hidden />
                </span>
                <p className="mt-2 text-sm font-medium">{t("engage.inboxEmpty")}</p>
                <p className="text-xs text-muted-foreground">{t("engage.inboxEmptyHint")}</p>
              </li>
            ) : (
              items.map((item) => {
                const inner = (
                  <>
                    <InboxIcon kind={item.kind} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className={cn("text-sm leading-snug", item.read ? "text-foreground/80" : "font-medium")}>
                        {item.title}
                      </span>
                      {item.body ? (
                        <span className="line-clamp-2 text-xs text-muted-foreground">{item.body}</span>
                      ) : null}
                      <span className="text-[11px] text-muted-foreground/80"><TimeAgo iso={item.createdAt} /></span>
                    </span>
                    {!item.read ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-hidden /> : null}
                  </>
                );
                const cls = "flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-foreground/[.03]";
                return (
                  <li key={item.id} className="border-b border-border/60 last:border-0">
                    {item.href ? (
                      <Link href={item.href} className={cls} onClick={() => void openItem(item)}>
                        {inner}
                      </Link>
                    ) : (
                      <button type="button" className={cls} onClick={() => void openItem(item)}>
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })
            )}
          </ul>
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-border bg-muted/40 px-4 py-2.5 text-center text-xs font-medium text-brand hover:bg-muted/70"
          >
            {t("engage.seeAll")}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
