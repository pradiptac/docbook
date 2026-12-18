"use client";

import Link from "next/link";

export function CmsTabs({
  current,
  tabs,
}: {
  current: string;
  tabs: { id: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-border pb-2">
      {tabs.map((t) => {
        const active = t.id === current;
        return (
          <Link
            key={t.id}
            href={`/admin/cms?category=${t.id}`}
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

export function CmsSubTabs({
  category,
  current,
  tabs,
}: {
  category: string;
  current: string;
  tabs: { id: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-border pb-2">
      {tabs.map((t) => {
        const active = t.id === current;
        return (
          <Link
            key={t.id}
            href={`/admin/cms?category=${category}&tab=${t.id}`}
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
