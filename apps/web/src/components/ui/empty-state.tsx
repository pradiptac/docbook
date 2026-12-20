import type { ComponentProps, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { MedicalArt, type MedicalArtName } from "@/components/illustrations/medical-art"
import { MedicalMotion, type MotionName } from "@/components/illustrations/medical-motion"

function EmptyState({
  icon,
  title,
  description,
  action,
  art = "empty",
  motion,
  className,
  ...props
}: Omit<ComponentProps<"div">, "title"> & {
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  /** Illustration above the text; pass false for a compact, icon-only state. */
  art?: MedicalArtName | false
  /** Looping motion graphic in place of the still picture. */
  motion?: MotionName
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[10px] border border-dashed border-border bg-canvas px-6 py-10 text-center",
        className
      )}
      {...props}
    >
      {art || motion ? (
        <div className="relative w-32">
          {motion ? <MedicalMotion name={motion} /> : art ? <MedicalArt name={art} /> : null}
          {icon ? (
            <div className="absolute right-0 bottom-1 flex size-9 items-center justify-center rounded-full bg-card text-brand-ink ring-1 ring-border [&_svg:not([class*='size-'])]:size-4">
              {icon}
            </div>
          ) : null}
        </div>
      ) : icon ? (
        <div className="flex size-10 items-center justify-center rounded-full bg-card text-muted-foreground ring-1 ring-border [&_svg:not([class*='size-'])]:size-5">
          {icon}
        </div>
      ) : null}
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  )
}

export { EmptyState }
