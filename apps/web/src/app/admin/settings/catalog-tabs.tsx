"use client";

import Link from "next/link";

export function CatalogTabs({
  section,
  param,
  current,
  tabs,
}: {
  section: string;
  param: "catalog" | "tab";
  current: string;
  tabs: { id: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-border pb-2">
      {tabs.map((t) => {
        const active = t.id === current;
        const href = `/admin/settings?section=${section}&${param}=${t.id}`;
        return (
          <Link
            key={t.id}
            href={href}
            className={`rounded-md px-3 py-1.5 text-sm ${
              active
                ? "bg-foreground/5 font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
