import type { LucideIcon } from "lucide-react";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** One part of a public policy page: icon beside the heading, text below. */
export function PolicySection({
  id,
  icon: Icon,
  hue,
  title,
  children,
}: {
  id?: string;
  icon: LucideIcon;
  hue: Hue;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-3 rounded-2xl border bg-card p-5">
      <h2 className="flex items-center gap-3 text-lg font-semibold">
        <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[hue])}>
          <Icon className="size-4.5" aria-hidden />
        </span>
        {title}
      </h2>
      <div className="flex flex-col gap-3 text-sm leading-relaxed [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&>ul]:flex [&>ul]:flex-col [&>ul]:gap-1.5 [&>ul>li]:ml-5 [&>ul>li]:list-disc">
        {children}
      </div>
    </section>
  );
}
