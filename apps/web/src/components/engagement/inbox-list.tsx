"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDateTime } from "@/lib/format-ist";
import { cn } from "@/lib/utils";
import { InboxIcon, TimeAgo, type InboxItem } from "./notification-bell";

/** As many as the API gives at once. */
const PAGE = 100;

export function InboxList({
  initial,
  initialUnread,
}: {
  initial: InboxItem[];
  initialUnread: number;
}) {
  const t = useT();
  const [items, setItems] = useState(initial);
  const [unread, setUnread] = useState(initialUnread);
  const [more, setMore] = useState(initial.length >= PAGE);
  const [loading, setLoading] = useState(false);

  async function markAll() {
    await fetch("/api/v1/me/notifications", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: "{}",
    }).catch(() => null);
    setUnread(0);
    setItems((prev) => prev.map((i) => ({ ...i, read: true })));
  }

  function markOne(item: InboxItem) {
    if (item.read) return;
    setUnread((u) => Math.max(0, u - 1));
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, read: true } : i)));
    void fetch("/api/v1/me/notifications", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: [item.id] }),
    }).catch(() => null);
  }

  async function loadMore() {
    const last = items[items.length - 1];
    if (!last) return;
    setLoading(true);
    const res = await fetch(
      `/api/v1/me/notifications?limit=${PAGE}&before=${encodeURIComponent(last.createdAt)}`,
      { cache: "no-store" },
    ).catch(() => null);
    setLoading(false);
    if (!res?.ok) return;
    const body = (await res.json()) as { items: InboxItem[] };
    setItems((prev) => [...prev, ...body.items]);
    setMore(body.items.length >= PAGE);
  }

  return (
    <section className="uv-panel p-0">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <p className="text-sm text-muted-foreground">
          {unread > 0 ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span className="size-2 rounded-full bg-brand" aria-hidden />
              {unread}
            </span>
          ) : (
            t("engage.inboxEmpty")
          )}
        </p>
        {unread > 0 ? (
          <button type="button" onClick={() => void markAll()} className="uv-btn-ghost h-8 gap-1.5 px-2.5 text-xs">
            <CheckCheck className="size-4" aria-hidden />
            {t("engage.markAllRead")}
          </button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <div className="flex items-center gap-3 px-6 py-10">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
            <Bell className="size-6" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-medium">{t("engage.inboxEmpty")}</p>
            <p className="text-sm text-muted-foreground">{t("engage.inboxEmptyHint")}</p>
          </div>
        </div>
      ) : (
        <DataList
          listId="patient-notifications"
          label={t("engage.notifications")}
          className="p-4"
          cardsClassName="-mx-4 divide-y divide-border/60 border-y border-border/60"
          columns={[
            { id: "date", header: t("engage.hDate") },
            { id: "title", header: t("engage.hTitle") },
            { id: "details", header: t("tourism.details") },
            { id: "new", header: t("engage.vmNew") },
          ]}
          rows={items.map((item) => {
            const inner = (
              <>
                <InboxIcon kind={item.kind} className="size-9" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={cn("text-sm", item.read ? "text-foreground/80" : "font-semibold")}>{item.title}</span>
                  {item.body ? <span className="text-sm text-muted-foreground">{item.body}</span> : null}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="text-xs text-muted-foreground"><TimeAgo iso={item.createdAt} /></span>
                  {!item.read ? <span className="size-2 rounded-full bg-brand" aria-hidden /> : null}
                </span>
              </>
            );
            const cls = cn(
              "flex w-full gap-3.5 px-5 py-4 text-left transition-colors hover:bg-foreground/[.025]",
              !item.read && "bg-brand-soft/40",
            );
            const titleCls = cn("text-left hover:text-brand", !item.read && "font-semibold");
            return {
              id: item.id,
              cells: {
                date: { v: formatDateTime(item.createdAt), sort: item.createdAt },
                title: {
                  v: item.title,
                  node: item.href ? (
                    <Link href={item.href} className={titleCls} onClick={() => markOne(item)}>
                      {item.title}
                    </Link>
                  ) : (
                    <button type="button" className={titleCls} onClick={() => markOne(item)}>
                      {item.title}
                    </button>
                  ),
                },
                details: { v: item.body },
                new: {
                  v: item.read ? null : t("engage.vmNew"),
                  node: item.read ? undefined : <span className="block size-2 rounded-full bg-brand" role="img" aria-label={t("engage.vmNew")} />,
                },
              },
              card: item.href ? (
                  <Link href={item.href} className={cls} onClick={() => markOne(item)}>
                    {inner}
                  </Link>
                ) : (
                  <button type="button" className={cls} onClick={() => markOne(item)}>
                    {inner}
                  </button>
                ),
            };
          })}
        />
      )}
      {more ? (
        <div className="border-t border-border p-3 text-center">
          <button type="button" disabled={loading} onClick={() => void loadMore()} className="uv-btn-secondary h-9 px-4 text-sm">
            {loading ? "…" : t("engage.loadMore")}
          </button>
        </div>
      ) : null}
    </section>
  );
}
