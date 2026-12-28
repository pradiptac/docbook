import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronRight,
  CreditCard,
  HeartPulse,
  LogOut,
  Settings,
  ShieldCheck,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import { getCurrentUserContext } from "@/lib/session";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { NameEditor } from "@/app/patient/account/name-editor";
import { signOutAction } from "@/app/patient/actions";
import { cn } from "@/lib/utils";

export type AccountArea = "admin" | "doctor" | "clinic" | "coordinator" | "partner";

const AREA_ROLES: Record<AccountArea, string[]> = {
  admin: ["SUPER_ADMIN"],
  doctor: ["DOCTOR"],
  clinic: ["CLINIC_OWNER", "CLINIC_STAFF", "SUPER_ADMIN"],
  coordinator: ["TOURISM_COORDINATOR", "SUPER_ADMIN"],
  // Anyone can apply as a travel partner, and gets the role on approval only.
  partner: ["TOURISM_PARTNER", "PATIENT", "DOCTOR", "DOCTOR_ASSISTANT", "CLINIC_OWNER", "CLINIC_STAFF", "TOURISM_COORDINATOR"],
};

const ROLE_LABEL: Record<string, string> = {
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  CLINIC_OWNER: "Clinic owner",
  CLINIC_STAFF: "Clinic staff",
  DOCTOR_ASSISTANT: "Doctor's assistant",
  TOURISM_COORDINATOR: "Tourism coordinator",
  TOURISM_PARTNER: "Travel partner",
  SUPER_ADMIN: "Super admin",
};

const ROLE_TONE: Record<string, string> = {
  PATIENT: "bg-hue-sky-soft text-hue-sky",
  DOCTOR: "bg-hue-teal-soft text-hue-teal",
  CLINIC_OWNER: "bg-hue-lavender-soft text-hue-lavender",
  CLINIC_STAFF: "bg-hue-mint-soft text-hue-mint",
  DOCTOR_ASSISTANT: "bg-hue-sky-soft text-hue-sky",
  TOURISM_COORDINATOR: "bg-hue-rose-soft text-hue-rose",
  TOURISM_PARTNER: "bg-hue-amber-soft text-hue-amber",
  SUPER_ADMIN: "bg-hue-peach-soft text-hue-peach",
};

type Tile = { href: string; title: string; hint: string; icon: LucideIcon; tone: string };

const AREA_TILES: Record<AccountArea, Tile[]> = {
  admin: [
    { href: "/admin/settings", title: "Platform settings", hint: "Branding, payments, messages and SEO", icon: Settings, tone: "bg-hue-peach-soft text-hue-peach" },
    { href: "/admin/audit-log", title: "Audit log", hint: "Sign-ins, impersonation and changes", icon: ShieldCheck, tone: "bg-hue-sky-soft text-hue-sky" },
  ],
  doctor: [
    { href: "/doctor/settings", title: "Practice settings", hint: "Profile, fees, schedule and payments", icon: Settings, tone: "bg-hue-teal-soft text-hue-teal" },
    { href: "/doctor/subscription", title: "Plan & billing", hint: "Your subscription and invoices", icon: CreditCard, tone: "bg-hue-amber-soft text-hue-amber" },
  ],
  clinic: [
    { href: "/clinic/settings", title: "Clinic settings", hint: "Profile, OPD, staff and billing", icon: Settings, tone: "bg-hue-lavender-soft text-hue-lavender" },
    { href: "/clinic/subscription", title: "Plan & billing", hint: "Your subscription and invoices", icon: CreditCard, tone: "bg-hue-amber-soft text-hue-amber" },
  ],
  coordinator: [
    { href: "/notifications", title: "Notifications", hint: "Messages about your cases", icon: Bell, tone: "bg-hue-sky-soft text-hue-sky" },
  ],
  partner: [
    { href: "/notifications", title: "Notifications", hint: "Messages about your requests", icon: Bell, tone: "bg-hue-sky-soft text-hue-sky" },
  ],
};

const PORTALS: Array<Tile & { area: AccountArea | "patient"; roles: string[] }> = [
  { area: "admin", roles: ["SUPER_ADMIN"], href: "/admin", title: "Admin panel", hint: "Verification, plans and platform", icon: ShieldCheck, tone: "bg-hue-peach-soft text-hue-peach" },
  { area: "doctor", roles: ["DOCTOR"], href: "/doctor", title: "Doctor portal", hint: "Queue, patients and practice", icon: Stethoscope, tone: "bg-hue-teal-soft text-hue-teal" },
  { area: "clinic", roles: ["CLINIC_OWNER", "CLINIC_STAFF"], href: "/clinic", title: "Clinic portal", hint: "Branches, OPD and associations", icon: Building2, tone: "bg-hue-lavender-soft text-hue-lavender" },
  { area: "patient", roles: [], href: "/patient", title: "My health", hint: "Your own visits, records and family", icon: HeartPulse, tone: "bg-hue-rose-soft text-hue-rose" },
];

function TileLink({ tile }: { tile: Tile }) {
  const Icon = tile.icon;
  return (
    <Link
      href={tile.href}
      className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-foreground/15 hover:bg-foreground/[.02]"
    >
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", tile.tone)}>
        <Icon className="size-5" aria-hidden strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium text-foreground">{tile.title}</span>
        <span className="truncate text-sm text-muted-foreground">{tile.hint}</span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/**
 * The signed-in person's own account (name, roles, language, sign out),
 * shown inside whichever portal they are working in.
 */
export async function AccountOverview({ area, nextPath }: { area: AccountArea; nextPath: string }) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const roles = ctx.roles as readonly string[];
  if (!AREA_ROLES[area].some((r) => roles.includes(r))) redirect("/forbidden");
  const portals = PORTALS.filter((p) => p.area !== area && (p.roles.length === 0 || p.roles.some((r) => roles.includes(r))));
  const initials = (ctx.me.user.name || ctx.me.user.email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-hue-teal-soft text-lg font-semibold text-hue-teal">
          {initials}
        </span>
        <div className="min-w-0">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">Account</h1>
          <p className="truncate text-sm text-muted-foreground">{ctx.me.user.email}</p>
        </div>
      </div>

      <section className="uv-fade-up-delay uv-panel overflow-hidden p-1">
        <div className="uv-list-row px-3">
          <div className="min-w-0 flex-1">
            <p className="uv-label text-muted-foreground">Name</p>
            <NameEditor initialName={ctx.me.user.name} />
          </div>
        </div>
        <div className="uv-list-row px-3">
          <div className="min-w-0 flex-1">
            <p className="uv-label text-muted-foreground">Roles</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {roles.map((r) => (
                <span key={r} className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ROLE_TONE[r] ?? "bg-muted text-muted-foreground")}>
                  {ROLE_LABEL[r] ?? r}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="uv-fade-up-delay uv-panel flex flex-col gap-2 p-4">
        <div>
          <p className="font-heading text-lg font-semibold">App language</p>
          <p className="text-sm text-muted-foreground">Choose Hindi, Tamil, or other Indian languages</p>
        </div>
        <LanguageSwitcher />
      </section>

      <section className="uv-fade-up-delay flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">Settings</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {AREA_TILES[area].map((t) => (
            <TileLink key={t.href} tile={t} />
          ))}
        </div>
      </section>

      {portals.length ? (
        <section className="uv-fade-up-delay flex flex-col gap-2">
          <h2 className="text-sm font-medium text-muted-foreground">Switch to</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {portals.map((t) => (
              <TileLink key={t.href} tile={t} />
            ))}
          </div>
        </section>
      ) : null}

      <form action={signOutAction} className="uv-fade-up-delay-2">
        <button type="submit" className="uv-btn-ghost inline-flex h-11 w-full items-center justify-center gap-2">
          <LogOut className="size-4" aria-hidden />
          Sign out
        </button>
      </form>
    </div>
  );
}
