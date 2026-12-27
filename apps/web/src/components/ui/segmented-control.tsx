"use client"

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type SegmentedOption<T extends string> = {
  value: T
  label: ReactNode
  disabled?: boolean
}

function SegmentedControl<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: {
  options: readonly SegmentedOption<T>[]
  value?: T
  defaultValue?: T
  onValueChange?: (value: T) => void
  size?: "sm" | "md"
  className?: string
  "aria-label"?: string
}) {
  const [internal, setInternal] = useState<T | undefined>(
    defaultValue ?? options[0]?.value
  )
  const selected = value ?? internal
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function select(next: T) {
    if (value === undefined) setInternal(next)
    onValueChange?.(next)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const enabled = options
      .map((o, i) => ({ o, i }))
      .filter(({ o }) => !o.disabled)
    if (enabled.length === 0) return
    const current = enabled.findIndex(({ o }) => o.value === selected)
    let nextIdx: number
    if (event.key === "Home") nextIdx = 0
    else if (event.key === "End") nextIdx = enabled.length - 1
    else {
      const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1
      nextIdx = (Math.max(current, 0) + step + enabled.length) % enabled.length
    }
    const target = enabled[nextIdx]
    select(target.o.value)
    refs.current[target.i]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      data-slot="segmented-control"
      onKeyDown={onKeyDown}
      className={cn(
        "inline-flex w-fit items-center gap-0.5 rounded-full border border-border bg-card p-0.5",
        className
      )}
    >
      {options.map((option, index) => {
        const isSelected = option.value === selected
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            disabled={option.disabled}
            data-selected={isSelected || undefined}
            onClick={() => select(option.value)}
            className={cn(
              "db-press inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 font-medium whitespace-nowrap text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-50",
              size === "sm" ? "h-7 text-xs" : "h-8 text-[13px] max-md:min-h-10",
              isSelected && "bg-brand text-on-brand hover:text-on-brand shadow-low transition-[background-color,box-shadow,color] duration-[200ms] ease-[var(--ease-move)]"
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export { SegmentedControl, type SegmentedOption }
