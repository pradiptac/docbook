import Link from "next/link";
import {
  CalendarCheck,
  Phone,
  Pill,
  Search,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { simpleHome, todayIstDateString } from "@docbook/business-logic";
import { getTranslator } from "@/lib/i18n/server-t";
import { fmtDateTime } from "@/lib/status";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { MomentsCard } from "@/components/engagement/moments-card";
import { DailyTipCard } from "@/components/engagement/daily-tip-card";
import { QueuePosition } from "@/components/engagement/queue-position";
import { CheckinHomeCard } from "@/components/checkin/checkin-home-card";

/** "20:30" → "8:30 pm" */
function clock12(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (h == null || m == null || Number.isNaN(h)) return hhmm;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

type BigButton = {
  href: string;
  icon: LucideIcon;
  hue: Hue;
  label: string;
  hint: string;
  muted?: boolean;
  external?: boolean;
};

/** Plan H1: Home in Simple mode, four big buttons with the icon beside the words. */
export async function SimpleHome({
  userId,
  name,
}: {
  userId: string;
  name: string;
}) {
  const { t } = await getTranslator();
  const h = await simpleHome(prisma, userId);
  const first = name.trim().split(/\s+/)[0] || "";

  const medsHint =
    h.doses.total === 0
      ? t("engage.sMedsNone")
      : h.doses.left === 0
        ? t("engage.sMedsDone")
        : `${t("engage.sMedsLeft", { count: h.doses.left })}${h.doses.nextTime ? `, ${t("engage.sMedsNext", { time: clock12(h.doses.nextTime) })}` : ""}`;

  const buttons: BigButton[] = [
    {
      href: "/search",
      icon: Search,
      hue: "teal",
      label: t("engage.sBook"),
      hint: t("engage.sBookHint"),
    },
    {
      href: "/patient/medicines",
      icon: Pill,
      hue: "peach",
      label: t("engage.sMeds"),
      hint: medsHint,
    },
    h.nextVisit
      ? {
          href: `/patient/visit/${h.nextVisit.id}`,
          icon: CalendarCheck,
          hue: "sky",
          label: t("engage.sNext"),
          hint: [
            h.nextVisit.doctorName,
            fmtDateTime(h.nextVisit.startsAt),
            h.nextVisit.forName,
          ]
            .filter(Boolean)
            .join(" · "),
        }
      : {
          href: "/patient/appointments",
          icon: CalendarCheck,
          hue: "sky",
          label: t("engage.sNext"),
          hint: t("engage.sNextNone"),
          muted: true,
        },
    h.call
      ? {
          href: `tel:${h.call.phone.replace(/[^\d+]/g, "")}`,
          icon: Phone,
          hue: "mint",
          label: t("engage.sCall"),
          hint: `${h.call.place} · ${h.call.phone}`,
          external: true,
        }
      : {
          href: "/patient/appointments",
          icon: Phone,
          hue: "mint",
          label: t("engage.sCall"),
          hint: t("engage.sCallNone"),
          muted: true,
        },
  ];

  const today =
    h.nextVisit &&
    todayIstDateString(new Date(h.nextVisit.startsAt)) === todayIstDateString()
      ? h.nextVisit
      : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {first ? t("engage.sHello", { name: first }) : t("engage.sAsk")}
        </h1>
        {first ? (
          <p className="text-lg text-muted-foreground">{t("engage.sAsk")}</p>
        ) : null}
      </div>

      {/* Plan M1: the daily "I'm okay" tap comes first. */}
      <CheckinHomeCard userId={userId} big />

      <ul className="grid gap-3 sm:grid-cols-2">
        {buttons.map((b) => {
          const inner = (
            <>
              <span
                className={cn(
                  "grid size-14 shrink-0 place-items-center rounded-2xl",
                  HUE_TILE[b.hue],
                )}
              >
                <b.icon className="size-7" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-semibold leading-tight text-foreground">
                  {b.label}
                </span>
                <span
                  className={cn(
                    "mt-1 block text-base leading-snug",
                    b.muted ? "text-muted-foreground" : "text-foreground/80",
                  )}
                >
                  {b.hint}
                </span>
              </span>
            </>
          );
          const cls =
            "uv-fade-up flex min-h-24 items-center gap-4 rounded-2xl border-2 border-border bg-background p-4 transition-colors hover:border-brand hover:bg-brand-soft/40 active:scale-[0.99]";
          return (
            <li key={b.label}>
              {b.external ? (
                <a href={b.href} className={cls}>
                  {inner}
                </a>
              ) : (
                <Link href={b.href} className={cls}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      {today ? <QueuePosition appointmentId={today.id} variant="card" /> : null}

      {/* Plan I1: today's tip only (no quiz) in bigger text. */}
      <MomentsCard compact />
      <DailyTipCard compact />

      <Link
        href="/patient/account#simple"
        className="self-start text-base font-medium text-brand underline-offset-4 hover:underline"
      >
        {t("engage.sTurnOff")}
      </Link>
    </div>
  );
}
