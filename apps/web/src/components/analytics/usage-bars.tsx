export function DayBars({
  days,
}: {
  days: Array<{ date: string; count: number }>;
}) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <div className="flex h-40 items-end gap-1">
      {days.map((d) => (
        <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
          <div
            className="w-full rounded-t-md bg-primary/80 transition-[height]"
            style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
            title={`${d.date}: ${d.count}`}
          />
          <span className="text-[10px] text-muted-foreground">
            {d.date.slice(8)}
          </span>
        </div>
      ))}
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
              <span>{e.featureKey}</span>
              <span className="text-muted-foreground">
                {usage}
                {limit == null ? " / ∞" : ` / ${limit}`}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
