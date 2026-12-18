import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] border border-transparent text-sm font-medium whitespace-nowrap outline-none select-none disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "db-press bg-primary text-primary-foreground hover:bg-primary-hover",
        secondary:
          "db-press bg-foreground/6 text-foreground hover:bg-foreground/10 aria-expanded:bg-foreground/10",
        ghost:
          "db-press bg-transparent text-foreground hover:bg-foreground/6 aria-expanded:bg-foreground/6",
        destructive:
          "db-press bg-destructive-soft text-destructive hover:bg-destructive/15",
        brand:
          "db-press bg-brand text-on-brand hover:bg-brand-hover",
        link: "text-foreground underline-offset-4 transition-colors duration-150 hover:underline",
      },
      size: {
        sm: "h-8 gap-1.5 px-3 text-[13px] [&_svg:not([class*='size-'])]:size-3.5",
        md: "h-10 px-4 max-md:min-h-11",
        lg: "h-12 px-5 text-base",
        icon: "size-10 max-md:size-11",
      },
    },
    compoundVariants: [
      { variant: "link", className: "h-auto max-md:min-h-0 px-0" },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }
