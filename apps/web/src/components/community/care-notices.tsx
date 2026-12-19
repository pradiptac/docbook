"use client";

import { HeartHandshake, Info, PhoneCall } from "lucide-react";
import { EMERGENCY_NUMBER, MENTAL_HEALTH_HELPLINE } from "@docbook/validation";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** "General information, not a consultation" plus the always-on emergency line. Shown on every Q&A page. */
export function NotConsultationNotice({ className }: { className?: string }) {
  const t = useT();
  return (
    <aside
      aria-label={t("qa.noticeLabel")}
      className={cn("flex items-start gap-3 rounded-2xl border border-info/20 bg-info-soft/60 px-4 py-3 text-[13px] leading-relaxed text-foreground", className)}
    >
      <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
      <p>
        <span className="font-semibold">{t("qa.notConsultation")}</span>{" "}
        <span className="text-muted-foreground">{t("qa.emergencyLine", { n: EMERGENCY_NUMBER })}</span>
      </p>
    </aside>
  );
}

/** Calm but clear banner when emergency (or self-harm) words are found. */
export function EmergencyBanner({ selfHarm = false, className }: { selfHarm?: boolean; className?: string }) {
  const t = useT();
  return (
    <div
      role="alert"
      className={cn(
        "db-fade-in flex flex-col gap-2 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3.5 text-sm text-foreground",
        className,
      )}
    >
      <p className="flex items-center gap-2 font-semibold">
        <PhoneCall className="size-4 shrink-0 text-warning" aria-hidden />
        {t("qa.emergencyTitle")}
      </p>
      <p className="text-[13px] leading-relaxed">
        {t("qa.emergencyBody", { n: EMERGENCY_NUMBER })}{" "}
        <a href={`tel:${EMERGENCY_NUMBER}`} className="font-semibold text-foreground underline underline-offset-2">
          {t("qa.callNow", { n: EMERGENCY_NUMBER })}
        </a>
      </p>
      {selfHarm ? (
        <p className="flex items-start gap-2 rounded-xl bg-card/70 px-3 py-2 text-[13px] leading-relaxed">
          <HeartHandshake className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <span>
            {t("qa.selfHarmBody", { n: MENTAL_HEALTH_HELPLINE })}{" "}
            <a href={`tel:${MENTAL_HEALTH_HELPLINE}`} className="font-semibold underline underline-offset-2">
              {t("qa.callNow", { n: MENTAL_HEALTH_HELPLINE })}
            </a>
          </span>
        </p>
      ) : null}
    </div>
  );
}
