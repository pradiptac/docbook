"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { UserRoleName } from "@docbook/database";
import { useT } from "@/components/i18n/locale-provider";
import type { MessageKey } from "@docbook/i18n";
import { HUE_BAR, HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** Hues follow the people-pages colour language (patients sky, doctors teal …). */
const TABS: {
  role: UserRoleName | null;
  labelKey: MessageKey;
  hue: Hue;
}[] = [
  { role: null, labelKey: "admin.users.tabAll", hue: "amber" },
  { role: "PATIENT", labelKey: "admin.users.tabPatients", hue: "sky" },
  { role: "DOCTOR", labelKey: "admin.users.tabDoctors", hue: "teal" },
  { role: "CLINIC_OWNER", labelKey: "admin.users.tabClinicOwners", hue: "lavender" },
  { role: "CLINIC_STAFF", labelKey: "admin.users.tabClinicStaff", hue: "mint" },
  { role: "SUPER_ADMIN", labelKey: "admin.users.tabSuperAdmins", hue: "peach" },
  { role: "TOURISM_COORDINATOR", labelKey: "admin.users.tabTourismCoordinators", hue: "rose" },
  { role: "TOURISM_PARTNER", labelKey: "admin.users.tabTourismPartners", hue: "amber" },
];


export type UserRoleCounts = {
  all: number;
  byRole: Partial<Record<UserRoleName, number>>;
};

export function UserTypeTabs({ counts }: { counts: UserRoleCounts }) {
  const t = useT();
  const searchParams = useSearchParams();
  const activeRole = searchParams.get("role");

  function hrefFor(role: UserRoleName | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (role) params.set("role", role);
    else params.delete("role");
    params.set("page", "1");
    // Preserve q / pageSize / sort / dir; drop nothing else intentionally.
    const qs = params.toString();
    return qs ? `/admin/users?${qs}` : "/admin/users";
  }

  return (
    <div
      role="tablist"
      aria-label={t("admin.users.typeTabs")}
      title={t("admin.users.multiRoleHint")}
      className="mb-4 flex gap-1.5 overflow-x-auto pb-1"
    >
      {TABS.map((tab) => {
        const selected =
          tab.role === null ? !activeRole : activeRole === tab.role;
        const count =
          tab.role === null ? counts.all : (counts.byRole[tab.role] ?? 0);
        return (
          <Link
            key={tab.role ?? "all"}
            role="tab"
            aria-selected={selected}
            aria-controls="admin-users-panel"
            title={t("admin.users.multiRoleHint")}
            href={hrefFor(tab.role)}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors",
              selected
                ? cn("border-transparent", HUE_TILE[tab.hue])
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            <span aria-hidden className={cn("size-2 rounded-full", HUE_BAR[tab.hue])} />
            {t(tab.labelKey)}
            <span
              className={cn(
                "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs tabular-nums",
                selected ? "bg-background/60" : "bg-muted",
              )}
            >
              {count}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
