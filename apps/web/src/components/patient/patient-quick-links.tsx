import Link from "next/link";
import { FlaskConical, HeartPulse, LifeBuoy, Stethoscope, Users, type LucideIcon } from "lucide-react";
import type { getTranslator } from "@/lib/i18n/server-t";
import { PATIENT_NAV } from "@/components/layout/nav-config";
import { HUE_TILE, type Hue } from "@/lib/hues";

type T = Awaited<ReturnType<typeof getTranslator>>["t"];

/** What each group holds; names and icons come from the menu, so the two always agree. */
export const QUICK_LINK_GROUPS: Array<{ id: string; label: string; icon: LucideIcon; hue: Hue; pages: string[] }> = [
  {
    id: "doctor",
    label: "See a doctor",
    icon: Stethoscope,
    hue: "teal",
    pages: ["appointments", "consults", "telemedicine", "opinions", "referrals", "waitlist", "procedures", "medical-tourism"],
  },
  {
    id: "medicines",
    label: "Medicines and tests",
    icon: FlaskConical,
    hue: "sky",
    pages: ["prescriptions", "medicines", "reminders", "lab-tests", "checkups", "vaccines", "handouts"],
  },
  {
    id: "health",
    label: "My health",
    icon: HeartPulse,
    hue: "mint",
    pages: ["health", "timeline", "diary", "activity", "goals", "checks", "exercises", "diet", "sugar", "joints", "breathe", "mind", "quit"],
  },
  {
    id: "family",
    label: "Family",
    icon: Users,
    hue: "lavender",
    pages: ["family", "caregivers", "children", "pregnancy", "cycle", "check-in", "falls", "emergency"],
  },
  {
    id: "help",
    label: "Bills, plans and help",
    icon: LifeBuoy,
    hue: "amber",
    pages: ["invoices", "insurance", "care-plan", "points", "refer", "questions", "programs", "events", "privacy"],
  },
];

const MENU = new Map(PATIENT_NAV.flatMap((g) => g.items).map((item) => [item.href, item]));

/** Every patient tool, grouped by what the patient wants to do. */
export function PatientQuickLinks({ t, tourismOn, activityOn }: { t: T; tourismOn: boolean; activityOn: boolean }) {
  return (
    <section aria-labelledby="home-links" className="uv-fade-up-delay flex flex-col gap-3">
      <h2 id="home-links" className="text-base font-semibold">
        Quick links
      </h2>
      <div className="grid gap-3 lg:grid-cols-2">
        {QUICK_LINK_GROUPS.map((group) => {
          const GroupIcon = group.icon;
          const items = group.pages
            .map((page) => MENU.get(`/patient/${page}`))
            .filter((i) => i !== undefined)
            .filter((i) => (i.feature !== "tourism" || tourismOn) && (i.feature !== "activity" || activityOn));
          return (
            <section
              key={group.id}
              aria-labelledby={`links-${group.id}`}
              className="uv-panel flex flex-col gap-3 p-4 lg:last:odd:col-span-2"
            >
              <div className="flex items-center gap-3">
                <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl ${HUE_TILE[group.hue]}`}>
                  <GroupIcon className="size-[18px]" aria-hidden />
                </span>
                <h3 id={`links-${group.id}`} className="text-[15px] font-semibold">
                  {group.label}
                </h3>
              </div>
              <ul className="flex flex-wrap gap-2">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-brand/50 hover:text-brand"
                      >
                        <Icon className="size-4 shrink-0 text-brand" aria-hidden />
                        {item.labelKey ? t(item.labelKey) : item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
