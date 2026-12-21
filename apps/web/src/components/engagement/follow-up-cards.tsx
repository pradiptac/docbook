"use client";

import Link from "next/link";
import { useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

export type FollowUpCard = {
  id: string;
  dueDate: string;
  note: string | null;
  overdue: boolean;
  patientName: string;
  doctor: { slug: string; name: string; speciality: string | null };
};

function fmt(iso: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

/** Doctor-advised revisits with a book button. */
export function FollowUpCards({ initial }: { initial: FollowUpCard[] }) {
  const t = useT();
  const [items, setItems] = useState(initial);
  if (items.length === 0) return null;

  async function dismiss(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await fetch(`/api/v1/me/follow-ups/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">{t("engage.followUpsTitle")}</h2>
      <ul className="flex flex-col gap-3">
        {items.map((f) => (
          <li
            key={f.id}
            className="relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-brand/25 bg-gradient-to-br from-brand-soft via-background to-brand-soft/40 p-4 sm:flex-row sm:items-center sm:p-5"
          >
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                <RotateCcw className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {t("engage.followUpAround", { doctor: f.doctor.name, name: f.patientName, date: fmt(f.dueDate) })}
                </p>
                {f.note ? <p className="mt-0.5 text-sm text-muted-foreground">{f.note}</p> : null}
                {f.overdue ? (
                  <span className="mt-1.5 inline-flex rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">
                    {t("engage.overdue")}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link href={`/book/${f.doctor.slug}`} className="uv-btn-primary h-9 px-4 text-sm">
                {t("engage.bookFollowUp")}
              </Link>
              <button
                type="button"
                onClick={() => void dismiss(f.id)}
                aria-label={t("engage.dismiss")}
                title={t("engage.dismiss")}
                className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
