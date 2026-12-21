import { Armchair, Baby, Droplet, HeartPulse, Mars, Users, Venus, type LucideIcon } from "lucide-react";
import type { Hue } from "@/lib/hues";

/** Who a health checkup package is for: label, icon and colour. */
export type CheckupAudienceMeta = {
  id: "everyone" | "women" | "men" | "seniors" | "children" | "diabetes" | "heart";
  label: string;
  /** Section heading on /health-checkups. */
  title: string;
  blurb: string;
  icon: LucideIcon;
  hue: Hue;
};

export const CHECKUP_AUDIENCE_META: CheckupAudienceMeta[] = [
  { id: "everyone", label: "Everyone", title: "Full body checkups", blurb: "A yearly look at blood counts, sugar, kidneys, liver and more.", icon: Users, hue: "teal" },
  { id: "women", label: "Women", title: "For women", blurb: "Thyroid, iron, vitamins and hormones that matter for women.", icon: Venus, hue: "rose" },
  { id: "men", label: "Men", title: "For men", blurb: "Heart, sugar, liver and vitamin checks suited to men.", icon: Mars, hue: "sky" },
  { id: "seniors", label: "Seniors", title: "For seniors (60+)", blurb: "Wider checks for bones, kidneys, heart and sugar after 60.", icon: Armchair, hue: "lavender" },
  { id: "children", label: "Children", title: "For children", blurb: "Gentle checks for growth, blood counts and vitamins.", icon: Baby, hue: "peach" },
  { id: "diabetes", label: "Diabetes", title: "Diabetes care", blurb: "HbA1c, sugar, kidneys and cholesterol to keep diabetes in check.", icon: Droplet, hue: "amber" },
  { id: "heart", label: "Heart", title: "Heart health", blurb: "Cholesterol, sugar and other markers linked to heart health.", icon: HeartPulse, hue: "mint" },
];

export function checkupAudience(id: string | null | undefined): CheckupAudienceMeta | null {
  return CHECKUP_AUDIENCE_META.find((a) => a.id === id) ?? null;
}
