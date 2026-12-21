import type { ComponentType, CSSProperties } from "react";
import {
  Activity,
  Bone,
  Brain,
  Cross,
  Dna,
  HeartPulse,
  Hospital,
  Microscope,
  Pill,
  Stethoscope,
  Thermometer,
} from "lucide-react";
import { MedicalSpot, type MedicalSpotName as SpotName } from "@/components/illustrations/medical-spots";
import { cn } from "@/lib/utils";

type Glyph = ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;

/** Calm care objects only, no needles. Hand-placed so the icons sit in the margins, never under the headline. */
const DRIFT: Array<{ icon: Glyph; top: string; left: string; size: number; r: number; delay: number }> = [
  { icon: Stethoscope, top: "8%", left: "3%", size: 40, r: -12, delay: 0 },
  { icon: HeartPulse, top: "70%", left: "6%", size: 34, r: 8, delay: -2 },
  { icon: Pill, top: "86%", left: "34%", size: 26, r: 30, delay: -4 },
  { icon: Microscope, top: "6%", left: "48%", size: 30, r: 6, delay: -1 },
  { icon: Dna, top: "14%", left: "88%", size: 34, r: -18, delay: -3 },
  { icon: Thermometer, top: "62%", left: "93%", size: 28, r: 14, delay: -5 },
  { icon: Brain, top: "88%", left: "70%", size: 30, r: -6, delay: -2.5 },
  { icon: Bone, top: "40%", left: "1.5%", size: 26, r: 40, delay: -6 },
  { icon: Hospital, top: "92%", left: "52%", size: 26, r: 0, delay: -3.5 },
  { icon: Cross, top: "36%", left: "96%", size: 22, r: 0, delay: -1.5 },
  { icon: Activity, top: "4%", left: "24%", size: 26, r: 0, delay: -4.5 },
];

/**
 * The hero's medical backdrop: a soft wash, a slow ECG trace across the
 * middle and line icons drifting in the margins. Decorative only.
 */
export function HeroMedicalBackdrop() {
  return (
    <div aria-hidden className="cms-med-backdrop pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <svg className="cms-med-ecg absolute inset-x-0 bottom-4 h-20 w-full" viewBox="0 0 1200 96" preserveAspectRatio="none" fill="none">
        <path
          d="M0 48h300l16-6 12 6h40l10-36 14 70 12-48 10 14h120l16-6 12 6h240l10-36 14 70 12-48 10 14h330"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          pathLength={1}
        />
      </svg>
      {DRIFT.map(({ icon: Icon, top, left, size, r, delay }, i) => (
        <span
          key={i}
          className={cn("cms-med-drift absolute", i % 2 ? "cms-bob-slow" : "cms-bob", i > 6 && "max-sm:hidden")}
          style={{ top, left, width: size, height: size, ["--r" as string]: `${r}deg`, animationDelay: `${delay}s` } as CSSProperties}
        >
          <Icon className="size-full" strokeWidth={1.25} aria-hidden />
        </span>
      ))}
    </div>
  );
}

const FLOAT: Array<{ spot: SpotName; pos: string; cls?: string; delay: number }> = [
  { spot: "heart", pos: "-left-10 -top-6", cls: "cms-med-beat", delay: 0 },
  { spot: "stethoscope", pos: "-right-5 top-1/3", delay: -2 },
  { spot: "pillBottle", pos: "-left-4 bottom-10", delay: -4 },
  { spot: "microscope", pos: "-right-3 -bottom-4", delay: -1 },
];

/** Small animated care badges floating around the hero's right-hand visual. */
export function HeroFloatingIcons() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 max-sm:hidden">
      {FLOAT.map(({ spot, pos, cls, delay }) => (
        <span
          key={spot}
          className={cn("cms-bob absolute z-10 size-14 rounded-[18px] shadow-[0_12px_24px_-12px_rgb(15_42_40/0.35)]", pos)}
          style={{ animationDelay: `${delay}s` }}
        >
          <MedicalSpot name={spot} className={cn("size-full", cls)} />
        </span>
      ))}
    </div>
  );
}
