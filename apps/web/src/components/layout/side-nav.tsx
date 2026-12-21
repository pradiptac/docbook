"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import { HUE_BAR, HUE_INK, hueAt } from "@/lib/hues";
import {
  activeHref,
  AREA_LABEL,
  navGroupsFor,
  type NavArea,
  type NavFeature,
  type NavGroup,
} from "./nav-config";

export function SideNav({
  area,
  clinicStaff = false,
  assistant = false,
  features,
  onNavigate,
  className,
}: {
  area: NavArea;
  clinicStaff?: boolean;
  assistant?: boolean;
  features?: NavFeature[];
  onNavigate?: () => void;
  className?: string;
}) {
  const groups = navGroupsFor(area, { clinicStaff, features, assistant });
  return (
    <nav
      aria-label={`${AREA_LABEL[area]} navigation`}
      className={cn("flex flex-col", className)}
    >
      <NavGroups groups={groups} onNavigate={onNavigate} />
    </nav>
  );
}

/**
 * Accordion ("piano") groups: one open at a time. The group holding the
 * current page opens on its own; the others fold to a single key.
 */
export function NavGroups({
  groups,
  onNavigate,
}: {
  groups: NavGroup[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname() ?? "/";
  const t = useT();
  const baseId = useId();
  const current = activeHref(groups, pathname);
  const activeGroup = groups.find((g) => g.items.some((it) => it.href === current))?.label ?? groups[0]?.label ?? null;
  const [open, setOpen] = useState<string | null>(activeGroup);
  // Follow navigation into another group (adjusting state while rendering).
  const [seen, setSeen] = useState(activeGroup);
  if (seen !== activeGroup) {
    setSeen(activeGroup);
    setOpen(activeGroup);
  }

  return (
    <div className="flex flex-col gap-1.5">
      {groups.map((group, gi) => {
        const isOpen = open === group.label;
        const holdsActive = group.label === activeGroup;
        const panelId = `${baseId}-g${gi}`;
        const label = group.labelKey ? t(group.labelKey) : group.label;
        return (
          <div
            key={group.label}
            className={cn(
              "rounded-xl border transition-[background-color,border-color,box-shadow] duration-300",
              isOpen
                ? "border-border bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_20px_-16px_rgb(15_42_40/0.35)]"
                : "border-transparent",
            )}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? null : group.label)}
              className={cn(
                "group/key relative flex h-9 w-full items-center gap-2 rounded-xl px-2.5 text-left text-[13px] font-semibold",
                "transition-[background-color,color,transform] duration-200 active:translate-y-px",
                "focus-visible:outline-2 focus-visible:outline-offset-1",
                isOpen ? "text-foreground" : "text-muted-foreground hover:bg-foreground/[.04] hover:text-foreground",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "h-4 w-1 rounded-full transition-colors duration-300",
                  holdsActive || isOpen ? HUE_BAR[hueAt(gi)] : "bg-foreground/10 group-hover/key:bg-foreground/20",
                )}
              />
              <span className="flex-1 truncate">{label}</span>
              <span className="rounded-full bg-foreground/[.05] px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                {group.items.length}
              </span>
              <ChevronDown
                aria-hidden
                className={cn("size-4 shrink-0 transition-transform duration-300 motion-reduce:transition-none", isOpen && "rotate-180")}
              />
            </button>
            <div
              id={panelId}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
              inert={!isOpen}
            >
              <ul className="flex min-h-0 flex-col gap-0.5 overflow-hidden px-1.5 pb-1.5">
                {group.items.map((item) => {
                  const active = item.href === current;
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "db-press flex h-8 items-center gap-2.5 rounded-[10px] px-2.5 text-sm",
                          "focus-visible:outline-2 focus-visible:outline-offset-1",
                          active
                            ? "bg-brand-soft font-medium text-brand-ink"
                            : "text-muted-foreground hover:bg-foreground/[.04] hover:text-foreground",
                        )}
                      >
                        <Icon aria-hidden className={cn("size-4 shrink-0", HUE_INK[hueAt(gi)])} strokeWidth={1.75} />
                        <span className="truncate">{item.labelKey ? t(item.labelKey) : item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        );
      })}
    </div>
  );
}
