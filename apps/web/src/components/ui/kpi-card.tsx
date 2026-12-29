import type { ComponentProps, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { HUE_TILE, type Hue } from "@/lib/hues"

type KpiTrend = "up" | "down" | "flat"

const trendClass: Record<KpiTrend, string> = {
  up: "text-success",
  down: "text-destructive",
  flat: "text-muted-foreground",
}

function KpiCard({
  label,
  value,
  delta,
  trend = "flat",
  hint,
  icon,
  tone = "teal",
  className,
  ...props
}: ComponentProps<"div"> & {
  /** Colour of the icon tile. */
  tone?: Hue
  label: ReactNode
  value: ReactNode
  /** Change vs. previous period, e.g. "+12%". */
  delta?: ReactNode
  trend?: KpiTrend
  hint?: ReactNode
  icon?: ReactNode
}) {
  const body = (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
      <p className="text-xl leading-7 font-semibold tabular-nums text-foreground [overflow-wrap:anywhere] @min-[13rem]:text-2xl @min-[13rem]:leading-8">
        {value}
      </p>
      {delta || hint ? (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {delta ? (
            <span className={cn("font-medium tabular-nums", trendClass[trend])}>
              {delta}
            </span>
          ) : null}
          {hint}
        </p>
      ) : null}
    </div>
  )
  return (
    <div
      data-slot="kpi-card"
      className={cn(
        "db-fade-in @container rounded-card border border-card-line bg-card shadow-card",
        className
      )}
      {...props}
    >
      <div className="flex h-full items-center gap-3 p-4 @min-[13rem]:gap-3.5 @min-[16rem]:p-5">
      {icon ? (
        <span className={cn("inline-flex size-10 @min-[13rem]:size-11 shrink-0 items-center justify-center rounded-2xl [&_svg:not([class*='size-'])]:size-5", HUE_TILE[tone])}>
          {icon}
        </span>
      ) : null}
      {body}
      </div>
    </div>
  )
}

export { KpiCard, type KpiTrend }
