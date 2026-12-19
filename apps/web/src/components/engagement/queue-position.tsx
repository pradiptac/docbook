"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

type Q = { ahead: number; etaMin: number; runningLateMin: number | null } | null;

/** Live "2 people ahead of you, about 25 min" for today's visit. Refreshes every minute. */
export function QueuePosition({ appointmentId }: { appointmentId: string }) {
  const t = useT();
  const [q, setQ] = useState<Q>(null);

  useEffect(() => {
    let alive = true;
    async function tick() {
      const res = await fetch(`/api/v1/me/visits/${appointmentId}?queue=1`, { cache: "no-store" }).catch(() => null);
      if (res?.ok && alive) setQ(((await res.json()) as { queue: Q }).queue);
    }
    const first = setTimeout(() => void tick(), 0);
    const id = setInterval(() => void tick(), 60_000);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(id);
    };
  }, [appointmentId]);

  if (!q) return null;
  return (
    <p className="db-pop-in inline-flex w-fit flex-wrap items-center gap-1.5 rounded-xl bg-brand-soft px-3 py-1 text-xs font-medium text-brand">
      <Timer className="size-3.5" aria-hidden />
      {q.ahead > 0 ? <span>{t("engage.qAhead", { count: q.ahead })} ·</span> : q.etaMin <= 20 ? <span>{t("engage.qNext")}</span> : null}
      {q.etaMin > 0 ? <span>{t("engage.qEta", { min: q.etaMin })}</span> : null}
      {q.runningLateMin ? <span>· {t("engage.qLate", { min: q.runningLateMin })}</span> : null}
    </p>
  );
}
