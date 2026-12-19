import {
  Baby,
  BadgeCheck,
  CalendarClock,
  Check,
  Clock,
  Heart,
  Hospital,
  IndianRupee,
  Lock,
  MapPin,
  Phone,
  Pill,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";

export const CMS_ICONS: Record<string, LucideIcon> = {
  search: Search,
  calendar: CalendarClock,
  check: Check,
  shield: ShieldCheck,
  heart: Heart,
  stethoscope: Stethoscope,
  video: Video,
  clock: Clock,
  lock: Lock,
  rupee: IndianRupee,
  users: Users,
  star: Star,
  pill: Pill,
  baby: Baby,
  phone: Phone,
  map: MapPin,
  sparkles: Sparkles,
  hospital: Hospital,
  verified: BadgeCheck,
};

export function CmsIcon({ name, className }: { name: unknown; className?: string }) {
  const Icon = CMS_ICONS[typeof name === "string" ? name : ""] ?? Check;
  return <Icon className={className} aria-hidden />;
}
