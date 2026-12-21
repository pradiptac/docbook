import Link from "next/link";
import {
  BadgeCheck,
  Camera,
  ChevronRight,
  Clock,
  GraduationCap,
  IndianRupee,
  Languages,
  MapPin,
  MessageSquare,
  PenLine,
  Phone,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";
import { HUE_TILE, hueAt } from "@/lib/hues";

type Item = { key: string; label: string; done: boolean; weight: number; href: string };

const ICONS: Record<string, LucideIcon> = {
  photo: Camera,
  logo: Camera,
  bio: PenLine,
  description: PenLine,
  speciality: Stethoscope,
  qualification: GraduationCap,
  fee: IndianRupee,
  where: MapPin,
  branch: MapPin,
  hours: Clock,
  languages: Languages,
  verified: BadgeCheck,
  replies: MessageSquare,
  contact: Phone,
  doctors: Users,
};

function Ring({ score }: { score: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const tone = score >= 80 ? "text-hue-mint" : score >= 50 ? "text-hue-sky" : "text-hue-amber";
  return (
    <div className="relative grid size-14 shrink-0 place-items-center">
      <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="6" className="stroke-muted" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          className={tone}
        />
      </svg>
      <span className="text-sm font-semibold tabular-nums">{score}%</span>
    </div>
  );
}

/**
 * Compact "Profile X% complete" card for the doctor and clinic portal homes:
 * the score, the three biggest missing items as links and why it matters.
 * Renders nothing at 100%.
 */
export function ProfileStrengthCard({
  score,
  items,
  reason,
}: {
  score: number;
  items: Item[];
  reason: string;
}) {
  if (score >= 100) return null;
  const missing = items
    .filter((i) => !i.done)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3);
  if (!missing.length) return null;
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5" aria-label="Profile completeness">
      <div className="flex items-center gap-3 sm:w-64 sm:shrink-0">
        <Ring score={score} />
        <div className="min-w-0">
          <h2 className="text-base font-semibold">Profile {score}% complete</h2>
          <p className="text-xs text-muted-foreground">{reason}</p>
        </div>
      </div>
      <ul className="grid flex-1 gap-2 sm:grid-cols-3">
        {missing.map((m, i) => {
          const Icon = ICONS[m.key] ?? PenLine;
          return (
            <li key={m.key}>
              <Link
                href={m.href}
                className="group flex min-h-11 items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-sm transition-colors hover:bg-muted"
              >
                <span className={`grid size-7 shrink-0 place-items-center rounded-md ${HUE_TILE[hueAt(i)]}`}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 leading-snug">{m.label}</span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
