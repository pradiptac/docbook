import { EmptyState } from "@/components/ui/empty-state";
import { featureLabel } from "@/lib/feature-labels";
import { formatDateKey } from "@/lib/format-ist";

export function DayBars({
  days,
}: {
  days: Array<{ date: string; count: number }>;
}) {
  if (days.length === 0 || days.every((d) => d.count === 0)) {
    return (
      <EmptyState art={false}
        title="No bookings in this period"
        description="Daily booking counts will appear here once appointments come in."
      />
    );
  }

  const max = Math.max(1, ...days.map((d) => d.count));
  const labelEvery = days.length <= 14 ? 1 : Math.ceil(days.length / 10);

  return (
    <div
      role="img"
      aria-label={`Bookings per day, peak ${max}`}
      className="flex h-44 items-stretch gap-1"
    >
      {days.map((d, i) => {
        const showLabel = i % labelEvery === 0 || i === days.length - 1;
        return (
          <div
            key={d.date}
            className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5"
          >
            <div className="flex w-full flex-1 items-end">
              <div
                className="w-full rounded-t-[4px] bg-[var(--chart-1)] transition-[height] duration-300"
                style={{
                  height:
                    d.count === 0
                      ? "2px"
                      : `${Math.max(4, (d.count / max) * 100)}%`,
                  opacity: d.count === 0 ? 0.35 : 1,
                }}
                title={`${formatDateKey(d.date)}: ${d.count}`}
              />
            </div>
            <span
              aria-hidden
              className={`text-xs leading-none tabular-nums text-muted-foreground ${
                showLabel ? "" : "invisible"
              }`}
            >
              {d.date.slice(8)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function EntitlementMeters({
  entitlements,
}: {
  entitlements: Array<{
    featureKey: string;
    enabled: boolean;
    limit: number | null;
    usage: number | null;
  }>;
}) {
  const metered = entitlements.filter((e) => e.usage != null);
  if (metered.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No metered entitlements.</p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {metered.map((e) => {
        const limit = e.limit;
        const usage = e.usage ?? 0;
        const pct =
          limit == null || limit <= 0
            ? 0
            : Math.min(100, Math.round((usage / limit) * 100));
        return (
          <li key={e.featureKey} className="flex flex-col gap-1 text-sm">
            <div className="flex justify-between gap-2">
              <span>{featureLabel(e.featureKey)}</span>
              <span className="tabular-nums text-muted-foreground">
                {usage}
                {limit == null ? " / ∞" : ` / ${limit}`}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-[var(--chart-1)]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
