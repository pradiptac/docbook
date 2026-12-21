import { ShieldCheck } from "lucide-react";
import { HUE_TILE, hueFor } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** "Insurance accepted" chips for public doctor and clinic pages (max 8, then "and n more"). */
export function InsuranceChips({
  insurers,
  max = 8,
  className,
}: {
  insurers: Array<{ id: string; name: string }>;
  max?: number;
  className?: string;
}) {
  if (!insurers.length) return null;
  const shown = insurers.slice(0, max);
  const more = insurers.length - shown.length;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <ul className="flex flex-wrap gap-1.5" aria-label="Insurance accepted">
        {shown.map((i) => (
          <li
            key={i.id}
            className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", HUE_TILE[hueFor(i.name)])}
          >
            <ShieldCheck className="size-3.5" aria-hidden />
            {i.name}
          </li>
        ))}
        {more > 0 ? (
          <li
            className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground"
            title={insurers.slice(max).map((i) => i.name).join(", ")}
          >
            and {more} more
          </li>
        ) : null}
      </ul>
      <p className="text-xs text-muted-foreground">Check your cover with the doctor or clinic before your visit.</p>
    </div>
  );
}
