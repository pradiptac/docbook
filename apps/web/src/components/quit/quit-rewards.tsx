"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Award,
  Ban,
  CheckCircle2,
  Download,
  Gift,
  HelpCircle,
  RotateCcw,
  Share2,
  type LucideIcon,
} from "lucide-react";
import type { QuitView, StayAnswer } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

const ANSWER: Record<
  StayAnswer,
  { key: MessageKey; icon: LucideIcon; tone: string }
> = {
  free: {
    key: "engage.quitStayFree",
    icon: CheckCircle2,
    tone: "border-hue-mint/40 bg-hue-mint-soft text-hue-mint",
  },
  slips: {
    key: "engage.quitStaySlips",
    icon: RotateCcw,
    tone: "border-hue-amber/40 bg-hue-amber-soft text-hue-amber",
  },
  using: {
    key: "engage.quitStayUsing",
    icon: Ban,
    tone: "border-hue-rose/40 bg-hue-rose-soft text-hue-rose",
  },
};

function Tile({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-2xl",
        tone,
      )}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

/** Plan N3: "are you still tobacco-free?" at 6 and 12 months. */
export function StayCheck({
  v,
  busy,
  onAnswer,
  onRestart,
}: {
  v: QuitView;
  busy: boolean;
  onAnswer: (checkpoint: number, answer: StayAnswer) => void;
  onRestart: () => void;
}) {
  const t = useT();
  const last = v.stays[v.stays.length - 1];
  if (!v.stayCheck && !last) return null;
  if (!v.stayCheck && last)
    return (
      <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Tile
            icon={ANSWER[last.answer].icon}
            tone={ANSWER[last.answer].tone}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-semibold">
              {t(
                last.checkpoint === 12
                  ? "engage.quitStayAt12"
                  : "engage.quitStayAt6",
              )}
              {": "}
              {t(ANSWER[last.answer].key)}
            </p>
            <p className="text-sm text-muted-foreground">
              {last.answer === "using"
                ? t("engage.quitStayUsingHint")
                : t("engage.quitStayThanks")}
            </p>
            {last.answer === "using" ? (
              <button
                type="button"
                className="uv-btn-secondary mt-1 h-9 w-fit px-3 text-sm"
                onClick={onRestart}
              >
                {t("engage.quitRestart")}
              </button>
            ) : null}
          </div>
        </div>
      </section>
    );
  const c = v.stayCheck!;
  return (
    <section
      className="uv-panel flex flex-col gap-3 border-hue-sky/30 p-4 sm:p-5"
      data-testid="quit-stay-check"
    >
      <div className="flex items-start gap-3">
        <Tile icon={HelpCircle} tone="bg-hue-sky-soft text-hue-sky" />
        <div className="flex flex-col gap-0.5">
          <p className="text-sm text-muted-foreground">
            {t(c.checkpoint === 12 ? "engage.quitStay12" : "engage.quitStay6")}
          </p>
          <h2 className="text-lg font-semibold">{t("engage.quitStayAsk")}</h2>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {(Object.keys(ANSWER) as StayAnswer[]).map((a) => {
          const A = ANSWER[a];
          return (
            <button
              key={a}
              type="button"
              disabled={busy}
              onClick={() => onAnswer(c.checkpoint, a)}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors hover:brightness-95 disabled:opacity-60",
                A.tone,
              )}
            >
              <A.icon className="size-4 shrink-0" aria-hidden />
              {t(A.key)}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Plan N3: certificate, share picture and points earned on the plan. */
export function QuitRewards({ v }: { v: QuitView }) {
  const t = useT();
  const [shareErr, setShareErr] = useState(false);
  const p = v.progress;
  if (!p?.started) return null;

  async function share() {
    setShareErr(false);
    const url = "/api/v1/me/quit/card";
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const file = new File([blob], "tobacco-free.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "tobacco-free.png";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setShareErr(true);
    }
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {v.certificate ? (
        <section
          className="uv-panel flex items-start gap-3 border-hue-amber/30 p-4 sm:col-span-2 sm:p-5"
          data-testid="quit-cert-card"
        >
          <Tile icon={Award} tone="bg-hue-amber-soft text-hue-amber" />
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-semibold">
              {t("engage.quitCertReady", { date: v.certificate.reachedLabel })}
            </p>
            <Link
              href="/patient/quit/certificate"
              className="uv-btn-primary h-9 w-fit shrink-0 px-3 text-sm"
            >
              {t("engage.quitCertSee")}
            </Link>
          </div>
        </section>
      ) : null}
      <section className="uv-panel flex items-start gap-3 p-4 sm:p-5">
        <Tile icon={Share2} tone="bg-hue-lavender-soft text-hue-lavender" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-semibold">{t("engage.quitShare")}</p>
          <p className="text-sm text-muted-foreground">
            {t("engage.quitShareHint")}
          </p>
          <button
            type="button"
            className="uv-btn-secondary mt-1 h-9 w-fit px-3 text-sm"
            onClick={() => void share()}
          >
            <Download className="size-4" aria-hidden />
            {t("engage.quitShareDownload")}
          </button>
          {shareErr ? (
            <p role="alert" className="text-xs text-hue-rose">
              Could not make the picture. Please try again.
            </p>
          ) : null}
        </div>
      </section>
      <Link
        href="/patient/points"
        className="uv-panel flex items-center gap-3 p-4 transition-colors hover:bg-muted/40 sm:p-5"
      >
        <Tile icon={Gift} tone="bg-hue-peach-soft text-hue-peach" />
        <p className="font-semibold" data-testid="quit-points">
          {t("engage.quitPoints", { count: v.points })}
        </p>
      </Link>
    </div>
  );
}
