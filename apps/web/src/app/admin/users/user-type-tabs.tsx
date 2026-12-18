"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { UserRoleName } from "@docbook/database";
import { useT } from "@/components/i18n/locale-provider";
import type { MessageKey } from "@docbook/i18n";

const TABS: {
  role: UserRoleName | null;
  labelKey: MessageKey;
}[] = [
  { role: null, labelKey: "admin.users.tabAll" },
  { role: "PATIENT", labelKey: "admin.users.tabPatients" },
  { role: "DOCTOR", labelKey: "admin.users.tabDoctors" },
  { role: "CLINIC_OWNER", labelKey: "admin.users.tabClinicOwners" },
  { role: "CLINIC_STAFF", labelKey: "admin.users.tabClinicStaff" },
  { role: "SUPER_ADMIN", labelKey: "admin.users.tabSuperAdmins" },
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
      className="mb-4 flex gap-1 overflow-x-auto border-b border-border"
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
            title={t("admin.users.multiRoleHint")}
            href={hrefFor(tab.role)}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors ${
              selected
                ? "border-[var(--db-brand)] font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(tab.labelKey)}
            <span
              className={`ml-2 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                selected
                  ? "bg-[var(--db-brand-soft)] text-[var(--db-brand-ink)]"
                  : "bg-foreground/[.06] text-muted-foreground"
              }`}
            >
              {count}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
