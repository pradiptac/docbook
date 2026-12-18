"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import {
  activeHref,
  AREA_LABEL,
  navGroupsFor,
  type NavArea,
  type NavGroup,
} from "./nav-config";

export function SideNav({
  area,
  clinicStaff = false,
  onNavigate,
  className,
}: {
  area: NavArea;
  clinicStaff?: boolean;
  onNavigate?: () => void;
  className?: string;
}) {
  const groups = navGroupsFor(area, { clinicStaff });
  return (
    <nav
      aria-label={`${AREA_LABEL[area]} navigation`}
      className={cn("flex flex-col gap-5", className)}
    >
      <NavGroups groups={groups} onNavigate={onNavigate} />
    </nav>
  );
}

export function NavGroups({
  groups,
  onNavigate,
}: {
  groups: NavGroup[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname() ?? "/";
  const t = useT();
  const current = activeHref(groups, pathname);

  return (
    <>
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          <p className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
            {group.label}
          </p>
          <ul className="flex flex-col gap-0.5">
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
                      "flex h-8 items-center gap-2.5 rounded-[10px] px-2.5 text-sm transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-1",
                      active
                        ? "bg-black/[.06] font-medium text-foreground dark:bg-white/10"
                        : "text-muted-foreground hover:bg-black/[.04] hover:text-foreground dark:hover:bg-white/5",
                    )}
                  >
                    <Icon
                      aria-hidden
                      className="size-4 shrink-0"
                      strokeWidth={1.75}
                    />
                    <span className="truncate">
                      {item.labelKey ? t(item.labelKey) : item.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}
