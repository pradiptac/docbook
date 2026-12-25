"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CakeSlice,
  HeartHandshake,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Moment } from "@docbook/business-logic";
import { useLocale } from "@/components/i18n/locale-provider";
import { ReadAloud } from "@/components/accessibility/read-aloud";
import { TOPIC_ART } from "@/components/engagement/daily-tip-card";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

function art(m: Moment): { icon: LucideIcon; hue: Hue } {
  if (m.topic === "birthday") return { icon: CakeSlice, hue: "rose" };
  if (m.topic === "anniversary")
    return { icon: HeartHandshake, hue: "lavender" };
  if (m.level === "watch") return { icon: TriangleAlert, hue: "peach" };
  return TOPIC_ART[m.topic] ?? TOPIC_ART.general;
}

/** Plan I3: birthdays, "one year with Dr X", seasonal or local alerts and check-ups due, on Home. */
export function MomentsCard({ compact = false }: { compact?: boolean }) {
  const { t, locale } = useLocale();
  const [items, setItems] = useState<Moment[] | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/v1/me/moments?lang=${locale === "hi" ? "hi" : "en"}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { moments?: Moment[] } | null) => {
        if (live) setItems(j?.moments ?? []);
      })
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [locale]);

  async function close(key: string) {
    setItems((xs) => xs?.filter((m) => m.key !== key) ?? null);
    await fetch("/api/v1/me/moments/dismiss", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key }),
    }).catch(() => null);
  }

  const list = compact
    ? (items ?? []).filter((m) => m.kind !== "checkups").slice(0, 2)
    : (items ?? []);
  if (!list.length) return null;
  return (
    <section aria-label={t("engage.mTitle")} className="flex flex-col gap-2">
      {list.map((m) => {
        const a = art(m);
        return (
          <article
            key={m.key}
            className={cn(
              "uv-panel uv-fade-up flex items-start gap-3 p-4",
              m.level === "watch" && "border-hue-peach/40",
              m.kind === "birthday" && "bg-hue-rose-soft/40",
            )}
          >
            <span
              className={cn(
                "grid shrink-0 place-items-center rounded-2xl",
                compact ? "size-12" : "size-11",
                HUE_TILE[a.hue],
              )}
            >
              <a.icon className={compact ? "size-6" : "size-5"} aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h3
                lang={m.lang}
                className={cn(
                  "font-semibold",
                  compact ? "text-lg" : "text-base",
                )}
              >
                {m.title}
              </h3>
              <p
                lang={m.lang}
                className={cn(
                  "text-muted-foreground",
                  compact ? "text-base" : "text-sm",
                )}
              >
                {m.body}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {m.points ? (
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs font-medium",
                      HUE_TILE.amber,
                    )}
                  >
                    {t("engage.mPoints", { count: m.points })}
                  </span>
                ) : null}
                {m.href ? (
                  <Link
                    href={m.href}
                    className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm max-md:min-h-11"
                  >
                    {t("engage.mOpen")}{" "}
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                ) : null}
                {m.kind === "alert" ? (
                  <ReadAloud text={[m.title, m.body]} lang={m.lang} />
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void close(m.key)}
              aria-label={t("engage.mClose")}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted max-md:size-11"
            >
              <X className="size-4" aria-hidden />
            </button>
          </article>
        );
      })}
    </section>
  );
}
