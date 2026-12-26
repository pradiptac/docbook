import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small stat tiles with the icon beside the figure. */
export function KpiTiles({
  items,
}: {
  items: {
    icon: LucideIcon;
    tone: string;
    value: string | number;
    label: string;
  }[];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((k) => (
        <div key={k.label} className="uv-panel flex items-center gap-3 p-4">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              k.tone,
            )}
          >
            <k.icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xl font-semibold tabular-nums">{k.value}</p>
            <p className="text-xs text-muted-foreground">{k.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
