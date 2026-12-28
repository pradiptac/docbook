import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { TourismPlanDto } from "@docbook/business-logic";
import { PrintButton } from "@/components/print/print-button";
import { PlanList } from "./plan-list";
import type { T } from "./request-parts";

/** The trip plan on paper. It names the trip by its reference only, not by the treatment. */
export function PlanSheet({ plan, reference, back, t }: { plan: TourismPlanDto; reference: string; back: string; t: T }) {
  return (
    <div id="trip-plan-sheet" className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={back} className="inline-flex items-center gap-1 text-sm font-medium text-brand max-md:min-h-11">
          <ArrowLeft className="size-4" aria-hidden />
          {t("tourism.back")}
        </Link>
        {plan.entries.length ? <PrintButton label={t("tourism.plan.print")} className="uv-btn-primary h-9 px-4 text-sm max-md:min-h-11" /> : null}
      </div>
      <header>
        <h1 className="text-2xl leading-8 font-semibold text-heading">{t("tourism.plan.title")}</h1>
        <p className="text-sm text-muted-foreground tabular-nums">
          DoctorX · {reference}
        </p>
        <p className="text-xs text-muted-foreground">{t("tourism.plan.hint")}</p>
      </header>
      {plan.entries.length ? <PlanList entries={plan.entries} t={t} /> : <p className="text-sm text-muted-foreground">{t("tourism.plan.empty")}</p>}
    </div>
  );
}
