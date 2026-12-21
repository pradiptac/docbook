import type { ComponentProps } from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex h-5 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3",
  {
    variants: {
      tone: {
        neutral: "bg-foreground/6 text-foreground",
        brand: "bg-brand-soft text-brand-ink",
        info: "bg-info-soft text-info",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning",
        danger: "bg-destructive-soft text-destructive",
        muted: "bg-muted text-muted-foreground",
        solid: "bg-primary text-primary-foreground",
        teal: "bg-hue-teal-soft text-hue-teal",
        sky: "bg-hue-sky-soft text-hue-sky",
        lavender: "bg-hue-lavender-soft text-hue-lavender",
        peach: "bg-hue-peach-soft text-hue-peach",
        mint: "bg-hue-mint-soft text-hue-mint",
        amber: "bg-hue-amber-soft text-hue-amber",
        rose: "bg-hue-rose-soft text-hue-rose",
      },
      dot: {
        true: "before:size-1.5 before:rounded-full before:bg-current before:content-['']",
        false: "",
      },
    },
    defaultVariants: {
      tone: "neutral",
      dot: false,
    },
  }
)

type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>["tone"]>

function Badge({
  className,
  tone,
  dot,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ tone, dot }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants, type BadgeTone }
