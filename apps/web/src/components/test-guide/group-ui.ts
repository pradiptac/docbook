import {
  Activity,
  Apple,
  Bean,
  Bug,
  Candy,
  Droplet,
  Dna,
  Gem,
  HeartPulse,
  Salad,
  ShieldCheck,
  Sparkles,
  TestTube,
  type LucideIcon,
} from "lucide-react";
import type { TestGuideGroup } from "@docbook/business-logic";
import type { Hue } from "@/lib/hues";

/** Icon and colour of each topic in the test guide. */
export const GROUP_UI: Record<TestGuideGroup, { icon: LucideIcon; hue: Hue }> = {
  blood: { icon: Droplet, hue: "rose" },
  sugar: { icon: Candy, hue: "amber" },
  cholesterol: { icon: Activity, hue: "peach" },
  liver: { icon: Salad, hue: "mint" },
  kidney: { icon: Bean, hue: "lavender" },
  minerals: { icon: Gem, hue: "sky" },
  thyroid: { icon: Sparkles, hue: "teal" },
  vitamins: { icon: Apple, hue: "mint" },
  hormones: { icon: Dna, hue: "lavender" },
  heart: { icon: HeartPulse, hue: "rose" },
  infection: { icon: Bug, hue: "amber" },
  immune: { icon: ShieldCheck, hue: "sky" },
  urine: { icon: TestTube, hue: "teal" },
};
