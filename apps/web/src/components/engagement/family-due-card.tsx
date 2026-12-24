import Link from "next/link";
import {
  AlarmClock,
  ChevronRight,
  ClipboardList,
  Pill,
  Syringe,
  UsersRound,
} from "lucide-react";
import type { DueKind, FamilyDue } from "@docbook/business-logic";

const KIND: Record<DueKind, { icon: typeof Pill; tile: string }> = {
  program: { icon: ClipboardList, tile: "bg-hue-sky-soft text-hue-sky" },
  vaccine: { icon: Syringe, tile: "bg-hue-lavender-soft text-hue-lavender" },
  low_stock: { icon: Pill, tile: "bg-hue-amber-soft text-hue-amber" },
  doses: { icon: AlarmClock, tile: "bg-hue-teal-soft text-hue-teal" },
};

/** What's due for each person in the family, one tap to do it. */
export function FamilyDueCard({ people }: { people: FamilyDue[] }) {
  if (!people.length) return null;
  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <UsersRound className="size-4 text-hue-teal" aria-hidden />
        Due for your family
      </h2>
      <div className="grid gap-3 md:grid-cols-2">
        {people.map((p) => (
          <div key={p.key} className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {p.isSelf ? "You" : p.name}
            </span>
            <ul className="flex flex-col gap-1.5">
              {p.items.map((i, n) => {
                const k = KIND[i.kind];
                const Icon = k.icon;
                return (
                  <li key={`${i.kind}-${n}`}>
                    <Link
                      href={i.href}
                      className="flex items-center gap-3 rounded-xl border border-border px-3 py-2 transition-colors hover:border-brand"
                    >
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-lg ${k.tile}`}
                      >
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-sm font-medium">{i.title}</span>
                        <span
                          className={`text-xs ${i.urgent ? "text-hue-rose" : "text-muted-foreground"}`}
                        >
                          {i.detail}
                        </span>
                      </span>
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
