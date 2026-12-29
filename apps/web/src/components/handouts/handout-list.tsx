import Link from "next/link";
import { BookOpenText, ChevronRight } from "lucide-react";
import type { PatientHandoutList } from "@docbook/business-logic";
import { formatDateKey } from "@/lib/format-ist";

const TONES = [
  "bg-hue-sky-soft text-hue-sky",
  "bg-hue-teal-soft text-hue-teal",
  "bg-hue-lavender-soft text-hue-lavender",
  "bg-hue-peach-soft text-hue-peach",
  "bg-hue-mint-soft text-hue-mint",
];

type Handout = PatientHandoutList["handouts"][number];

/** One leaflet as a tappable row. */
export function HandoutRow({ h, index, compact }: { h: Handout; index: number; compact?: boolean }) {
  return (
    <Link
      href={`/patient/handouts/${h.id}`}
      className="uv-panel flex items-center gap-3 p-3 transition-colors hover:border-brand/40"
    >
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${TONES[index % TONES.length]}`}
      >
        <BookOpenText className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{h.title}</span>
        <span className="truncate text-xs text-muted-foreground">
          {h.titleHi ? (
            <>
              <span lang="hi">{h.titleHi}</span>
              {" · "}
            </>
          ) : null}
          {compact
            ? h.hasHindi
              ? "English and Hindi"
              : "English"
            : `${h.doctorName} · ${formatDateKey(h.visitOn.slice(0, 10))}${h.forName ? ` · for ${h.forName}` : ""}`}
        </span>
      </span>
      {!h.readAt ? (
        <span className="rounded-full bg-hue-amber-soft px-2 py-0.5 text-[11px] font-medium text-hue-amber">
          New
        </span>
      ) : null}
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </Link>
  );
}

/** Plan F3: leaflets as tappable rows; `compact` hides the doctor and date (used inside a visit). */
export function HandoutList({
  items,
  compact,
}: {
  items: Handout[];
  compact?: boolean;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((h, i) => (
        <li key={h.id}>
          <HandoutRow h={h} index={i} compact={compact} />
        </li>
      ))}
    </ul>
  );
}
