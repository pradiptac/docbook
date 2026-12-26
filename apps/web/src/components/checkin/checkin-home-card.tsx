import Link from "next/link";
import { CheckCircle2, Flame, HandHeart, HeartPulse } from "lucide-react";
import { prisma } from "@docbook/database";
import { checkinCard } from "@docbook/business-logic";
import { getTranslator } from "@/lib/i18n/server-t";
import { cn } from "@/lib/utils";

/** Plan M1: the daily check-in on Home: a big "I'm okay" prompt until it is done, then a quiet tick. */
export async function CheckinHomeCard({
  userId,
  big,
}: {
  userId: string;
  big?: boolean;
}) {
  const c = await checkinCard(prisma, userId);
  if (!c) return null;
  const { t } = await getTranslator();
  const done = c.state === "done";
  const unwell = c.status === "unwell";
  const Icon = done ? (unwell ? HeartPulse : CheckCircle2) : HandHeart;
  return (
    <Link
      href="/patient/check-in"
      className={cn(
        "uv-fade-up flex items-center gap-4 rounded-2xl border-2 transition-colors active:scale-[0.99]",
        big ? "min-h-24 p-4" : "p-3",
        done
          ? unwell
            ? "border-hue-amber/40 bg-hue-amber-soft/60"
            : "border-hue-mint/30 bg-hue-mint-soft/60"
          : "border-hue-mint bg-hue-mint-soft hover:bg-hue-mint-soft/70",
      )}
    >
      <span
        className={cn(
          "grid shrink-0 place-items-center rounded-2xl",
          big ? "size-14" : "size-11",
          done && !unwell
            ? "bg-hue-mint text-white"
            : unwell
              ? "bg-hue-amber-soft text-hue-amber"
              : "bg-hue-mint text-white",
        )}
      >
        <Icon className={big ? "size-7" : "size-5"} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block font-semibold leading-tight",
            big ? "text-xl" : "text-base",
          )}
        >
          {done ? t("engage.imokHomeDone") : t("engage.imokOk")}
        </span>
        <span
          className={cn(
            "mt-1 block text-foreground/80",
            big ? "text-base" : "text-sm",
          )}
        >
          {done
            ? unwell
              ? t("engage.imokDoneUnwell")
              : t("engage.imokDoneOk", { time: c.timeLabel ?? "" })
            : `${t("engage.imokHomeDue")} · ${t("engage.imokDue", { time: c.dueLabel })}`}
        </span>
      </span>
      {c.streak > 1 ? (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-hue-peach-soft px-2.5 py-1 text-xs font-semibold text-hue-peach">
          <Flame className="size-3.5" aria-hidden />
          {c.streak}
        </span>
      ) : null}
    </Link>
  );
}
