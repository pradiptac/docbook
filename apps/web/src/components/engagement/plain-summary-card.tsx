import {
  CircleAlert,
  ListChecks,
  MessageCircleHeart,
  Stethoscope,
} from "lucide-react";
import type { PlainSummary } from "@docbook/business-logic";
import { ReadAloud } from "@/components/accessibility/read-aloud";

/** "In short": why you came, what the doctor found, what to do, when to get help. */
export function PlainSummaryCard({
  summary,
  compact = false,
  listenLabel,
}: {
  summary: PlainSummary;
  compact?: boolean;
  /** Plan H2: show a Listen button with this label (the summary is in English). */
  listenLabel?: string;
}) {
  if (summary.empty) return null;
  const rows = [
    summary.why
      ? {
          icon: MessageCircleHeart,
          tone: "bg-hue-sky-soft text-hue-sky",
          label: "Why you went",
          text: summary.why,
        }
      : null,
    summary.found
      ? {
          icon: Stethoscope,
          tone: "bg-hue-lavender-soft text-hue-lavender",
          label: "What the doctor found",
          text: summary.found,
        }
      : null,
  ].filter((r): r is NonNullable<typeof r> => r !== null);
  return (
    <div className={`flex flex-col gap-3 ${compact ? "" : "uv-panel p-4"}`}>
      {compact ? null : (
        <h2 className="inline-flex items-center gap-2 text-base font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-hue-teal-soft text-hue-teal">
            <ListChecks className="size-4" aria-hidden />
          </span>
          In short
        </h2>
      )}
      {listenLabel ? (
        <ReadAloud
          lang="en"
          label={listenLabel}
          text={[
            ...rows.map((r) => `${r.label}: ${r.text}`),
            ...(summary.todo.length ? ["What to do:", ...summary.todo.map((x) => x.replace(/^•\s*/, ""))] : []),
            summary.watchFor ?? "",
          ]}
        />
      ) : null}
      {rows.map((r) => (
        <div key={r.label} className="flex items-start gap-3">
          <span
            className={`grid size-8 shrink-0 place-items-center rounded-lg ${r.tone}`}
          >
            <r.icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{r.label}</p>
            <p className="text-sm">{r.text}</p>
          </div>
        </div>
      ))}
      {summary.todo.length ? (
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-mint-soft text-hue-mint">
            <ListChecks className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">What to do</p>
            <ul className="flex flex-col gap-0.5 text-sm">
              {summary.todo.map((t, i) => (
                <li key={i} className={t.startsWith("•") ? "pl-2" : ""}>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      {summary.watchFor && !compact ? (
        <p className="flex items-start gap-2 rounded-xl bg-hue-amber-soft px-3 py-2 text-[13px] text-foreground">
          <CircleAlert
            className="mt-0.5 size-4 shrink-0 text-hue-amber"
            aria-hidden
          />
          {summary.watchFor}
        </p>
      ) : null}
    </div>
  );
}
