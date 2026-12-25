"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CircleCheck, Search, UserRound } from "lucide-react";
import type { MyCheckups } from "@docbook/business-logic";
import { useLocale } from "@/components/i18n/locale-provider";
import { TOPIC_ART } from "@/components/engagement/daily-tip-card";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** Plan I3: yearly check-ups for each person in the account. */
export function CheckupsBoard({ data }: { data: MyCheckups }) {
  const { t } = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function mark(subjectKey: string, itemKey: string, done: boolean) {
    setBusy(`${subjectKey}|${itemKey}`);
    setError(null);
    try {
      const r = await fetch("/api/v1/me/checkups", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subjectKey, itemKey, done }),
      });
      if (!r.ok)
        setError(
          ((await r.json().catch(() => null)) as { message?: string } | null)
            ?.message ?? "Try again.",
        );
      else router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {error ? (
        <p
          className="rounded-xl bg-hue-rose-soft px-4 py-3 text-sm text-hue-rose"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {data.people.map((p) => {
        const due = p.items.filter(
          (i) => i.dueYear <= data.year && !i.doneThisYear,
        );
        return (
          <section key={p.subjectKey} className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-full",
                  p.self ? HUE_TILE.teal : HUE_TILE.sky,
                )}
              >
                <UserRound className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">
                  {p.self ? `${p.name} (${t("engage.ckYou")})` : p.name}
                </h2>
                {p.age != null ? (
                  <p className="text-xs text-muted-foreground">
                    {t("engage.ckAge", { count: p.age })}
                  </p>
                ) : null}
              </div>
              {p.items.length ? (
                due.length ? (
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs font-medium",
                      HUE_TILE.peach,
                    )}
                  >
                    {due.length} · {t("engage.ckDue")}
                  </span>
                ) : (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                      HUE_TILE.mint,
                    )}
                  >
                    <CircleCheck className="size-3.5" aria-hidden />{" "}
                    {t("engage.ckAllDone")}
                  </span>
                )
              ) : null}
            </div>
            {p.age == null || p.needsDetails ? (
              <div className="uv-panel flex flex-wrap items-center gap-3 p-3 text-sm">
                <span className="min-w-0 flex-1 text-muted-foreground">
                  {p.age == null
                    ? t("engage.ckNeedDob")
                    : t("engage.ckNeedSex")}
                </span>
                <Link
                  href={p.self ? "/patient/health" : "/patient/family"}
                  className="uv-btn-secondary h-9 px-3 text-sm max-md:min-h-11"
                >
                  {t("engage.ckAddDetails")}
                </Link>
              </div>
            ) : null}
            {p.items.length ? (
              <ul className="grid gap-2 sm:grid-cols-2">
                {p.items.map((i) => {
                  const a = TOPIC_ART[i.topic] ?? TOPIC_ART.general;
                  const isDue = i.dueYear <= data.year && !i.doneThisYear;
                  const key = `${p.subjectKey}|${i.key}`;
                  return (
                    <li
                      key={i.key}
                      className={cn(
                        "uv-panel flex items-start gap-3 p-3",
                        !isDue && "opacity-80",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-xl",
                          HUE_TILE[a.hue],
                        )}
                      >
                        <a.icon className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p lang={data.lang} className="text-sm font-semibold">
                          {i.title}
                        </p>
                        <p
                          lang={data.lang}
                          className="text-xs text-muted-foreground"
                        >
                          {i.why}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {i.everyYears === 1
                            ? t("engage.ckYearly")
                            : t("engage.ckEvery", { count: i.everyYears })}
                          {" · "}
                          {i.doneThisYear
                            ? t("engage.ckDone")
                            : isDue
                              ? t("engage.ckDue")
                              : t("engage.ckNext", { year: i.dueYear })}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {i.doneThisYear ? (
                            <button
                              type="button"
                              disabled={busy === key}
                              onClick={() =>
                                void mark(p.subjectKey, i.key, false)
                              }
                              className={cn(
                                "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium max-md:min-h-11",
                                HUE_TILE.mint,
                              )}
                            >
                              <Check className="size-3.5" aria-hidden />{" "}
                              {t("engage.ckDone")} · {t("engage.ckUndo")}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy === key}
                              onClick={() =>
                                void mark(p.subjectKey, i.key, true)
                              }
                              className="uv-btn-secondary h-9 gap-1.5 px-3 text-xs max-md:min-h-11"
                            >
                              <Check className="size-3.5" aria-hidden />{" "}
                              {t("engage.ckMark")}
                            </button>
                          )}
                          {isDue ? (
                            <Link
                              href={`/search?q=${encodeURIComponent(i.search)}`}
                              className="uv-btn-ghost inline-flex h-9 items-center gap-1.5 px-3 text-xs max-md:min-h-11"
                            >
                              <Search className="size-3.5" aria-hidden />{" "}
                              {t("engage.ckFind")}
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
