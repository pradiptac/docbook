import type { ComponentProps } from "react"
import { getStatusMeta, type StatusKey } from "@/lib/status"
import { Badge } from "./badge"

function StatusBadge({
  status,
  label,
  dot = true,
  ...props
}: Omit<ComponentProps<typeof Badge>, "tone" | "children"> & {
  status: StatusKey | (string & {})
  /** Overrides the default English label (e.g. a translated string). */
  label?: string
}) {
  const meta = getStatusMeta(status)
  return (
    <Badge data-status={status} tone={meta.tone} dot={dot} {...props}>
      {label ?? meta.label}
    </Badge>
  )
}

export { StatusBadge }
