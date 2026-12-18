import type { ComponentProps, ReactNode } from "react"
import { cn } from "@/lib/utils"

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
  className,
  ...props
}: ComponentProps<"div"> & {
  label: ReactNode
  value: ReactNode
  /** Change vs. previous period, e.g. "+12%". */
  delta?: ReactNode
  trend?: KpiTrend
  hint?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div
      data-slot="kpi-card"
      className={cn(
        "db-fade-in flex flex-col gap-2 rounded-[10px] border border-border bg-card p-4",
        className
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        {icon ? (
          <span className="text-muted-foreground [&_svg:not([class*='size-'])]:size-4">
            {icon}
          </span>
        ) : null}
      </div>
      <p className="text-2xl leading-8 font-semibold tabular-nums text-foreground">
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
}

export { KpiCard, type KpiTrend }
