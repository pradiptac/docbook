"use client";

import { useState, useTransition } from "react";
import { accountPathForHome } from "@/lib/role-home";
import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import {
  BookHeart,
  ChevronDown,
  Hospital,
  MessageCircleHeart,
  LayoutDashboard,
  Search,
  Stethoscope,
  LogOut,
  Menu as MenuIcon,
  UserRound,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/branding/brand-mark";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useT } from "@/components/i18n/locale-provider";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { signOutAction } from "@/app/patient/actions";
import { cn } from "@/lib/utils";
import { AdminSearch } from "@/components/admin/admin-search";
import { NavGroups } from "./side-nav";
import { AppStoreButtons } from "@/components/marketing/store-buttons";
import { NotificationBell } from "@/components/engagement/notification-bell";
import { AppPromoBanner } from "@/components/marketing/app-promo-banner";
import { navGroupsFor, type NavArea, type NavFeature } from "./nav-config";

export type HeaderUser = {
  name: string;
  email: string;
  image: string | null;
};

export type HeaderBranding = {
  platformName: string;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  playStoreUrl?: string | null;
  appStoreUrl?: string | null;
  androidApkUrl?: string | null;
  /** Medical icons beside the menu links (CMS → General → Site options). */
  menuIcons?: boolean;
};

/**
 * `user === undefined` while the session is resolving: no auth actions are
 * rendered so signed-in users never see a flash of "Sign in".
 */
export function SiteHeaderBar({
  user,
  homeHref,
  variant = "marketing",
  area,
  clinicStaff = false,
  assistant = false,
  navFeatures,
  branding,
}: {
  user: HeaderUser | null | undefined;
  homeHref: string;
  variant?: "marketing" | "app";
  area?: NavArea;
  clinicStaff?: boolean;
  assistant?: boolean;
  navFeatures?: NavFeature[];
  branding?: HeaderBranding | null;
}) {
  const t = useT();
  const brandHref = user && variant === "app" ? homeHref : "/";
  const brandName = branding?.platformName?.trim() || t("common.brand");
  const icons = branding?.menuIcons ?? true;
  const navIcon = "size-4 shrink-0";

  return (
    <header
      className={cn(
        "uv-chrome-in sticky top-0 z-40 border-b backdrop-blur-md transition-[background-color,border-color,backdrop-filter] duration-[175ms] ease-[var(--ease-standard)]",
        variant === "app"
          ? "h-[var(--header-h,3rem)] border-card-line bg-card/75"
          : "h-[var(--header-h,3rem)] border-border bg-background/85",
      )}
    >
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <BrandMark
          href={brandHref}
          name={brandName}
          logoUrl={branding?.logoUrl}
          logoDarkUrl={branding?.logoDarkUrl}
          className="text-base"
          size="sm"
        />

        {area === "admin" && user ? <AdminSearch features={navFeatures ?? []} /> : null}
        {variant === "app" && area && area !== "admin" ? (
          <form
            action="/search"
            role="search"
            className="db-search-pill mx-2 hidden max-w-md flex-1 md:flex md:h-9 lg:mx-6"
          >
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="search"
              name="q"
              aria-label="Search doctors and specialities"
              placeholder="Search doctors, specialities"
              autoComplete="off"
            />
          </form>
        ) : null}

        <nav
          aria-label="Site"
          className="hidden min-w-0 items-center gap-1.5 whitespace-nowrap text-sm md:flex [&>a]:shrink-0"
        >
          <Link
            href="/search"
            className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-muted-foreground transition-colors duration-150 hover:bg-foreground/[.04] hover:text-foreground"
          >
            {icons ? <Stethoscope className={cn(navIcon, "text-hue-teal")} aria-hidden /> : null}
            {t("nav.findCare")}
          </Link>
          {variant === "marketing" && !area ? (
            /* One line high: a link that does not fit (long languages) drops out of view instead of breaking the bar. */
            <div className="hidden h-8 min-w-0 shrink flex-wrap justify-end gap-x-1.5 overflow-hidden lg:flex">
              <Link
                href="/questions"
                className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-muted-foreground transition-colors duration-150 hover:bg-foreground/[.04] hover:text-foreground"
              >
                {icons ? <MessageCircleHeart className={cn(navIcon, "text-hue-lavender")} aria-hidden /> : null}
                {t("qa.navLabel")}
              </Link>
              <Link
                href="/health"
                className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-muted-foreground transition-colors duration-150 hover:bg-foreground/[.04] hover:text-foreground"
              >
                {icons ? <BookHeart className={cn(navIcon, "text-hue-peach")} aria-hidden /> : null}
                {t("articles.navLabel")}
              </Link>
            </div>
          ) : null}
          {variant === "marketing" && !area ? <ProvidersMenu /> : null}
          <LanguageSwitcher compact />
          <ThemeSwitcher signedIn={Boolean(user)} />
          {user === undefined ? (
            <span aria-hidden className="size-8 rounded-full bg-muted" />
          ) : user ? (
            <>
              <NotificationBell />
              <AccountMenu user={user} homeHref={homeHref} />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-8 items-center rounded-[10px] px-2.5 text-muted-foreground transition-colors duration-150 hover:bg-foreground/[.04] hover:text-foreground"
              >
                {t("nav.signIn")}
              </Link>
              <Link
                href="/register"
                className="db-press inline-flex h-8 items-center rounded-[10px] bg-primary px-3 text-sm font-medium text-primary-foreground hover:brightness-110"
              >
                {t("nav.startFree")}
              </Link>
            </>
          )}
        </nav>

        {user ? (
          <div className="ml-auto md:hidden">
            <NotificationBell />
          </div>
        ) : null}
        <MobileMenu
          user={user}
          homeHref={homeHref}
          area={area}
          clinicStaff={clinicStaff}
          assistant={assistant}
          navFeatures={navFeatures}
          branding={branding}
        />
      </div>
      {area || !branding ? null : (
        <AppPromoBanner
          playStoreUrl={branding.playStoreUrl}
          appStoreUrl={branding.appStoreUrl}
          androidApkUrl={branding.androidApkUrl}
          platformName={brandName}
          logoUrl={branding.logoUrl}
        />
      )}
    </header>
  );
}

function initials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  const letters =
    parts.length >= 2
      ? `${parts[0]![0]}${parts[parts.length - 1]![0]}`
      : source.slice(0, 2);
  return letters.toUpperCase();
}

function Avatar({ user, className }: { user: HeaderUser; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 items-center justify-center overflow-hidden rounded-full bg-brand text-xs font-semibold text-on-brand",
        className,
      )}
    >
      {user.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.image} alt="" className="size-full object-cover" />
      ) : (
        initials(user.name, user.email)
      )}
    </span>
  );
}

/** Secondary, highlighted entry for doctors and clinics (patients stay first). */
function ProvidersMenu() {
  const t = useT();
  return (
    <Menu.Root>
      <Menu.Trigger className="inline-flex h-8 items-center gap-1.5 rounded-full border border-primary/25 bg-primary/[.06] px-3 text-[13px] font-medium text-primary transition-colors hover:bg-primary/[.1] data-[popup-open]:bg-primary/[.12]">
        <Stethoscope aria-hidden className="size-3.5" strokeWidth={2} />
        {t("nav.forProviders")}
        <ChevronDown aria-hidden className="size-3.5" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="db-popover min-w-52 rounded-[12px] border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
            <Menu.LinkItem closeOnClick className={menuItemClass} render={<Link href="/for-doctors" />}>
              <Stethoscope aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
              {t("home.doctor")}
            </Menu.LinkItem>
            <Menu.LinkItem closeOnClick className={menuItemClass} render={<Link href="/for-clinics" />}>
              <Hospital aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
              {t("home.clinic")}
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

const menuItemClass =
  "flex h-8 cursor-default items-center gap-2.5 rounded-[8px] px-2.5 text-sm text-foreground outline-none select-none data-[highlighted]:bg-foreground/[.06]";

function AccountMenu({
  user,
  homeHref,
}: {
  user: HeaderUser;
  homeHref: string;
}) {
  const t = useT();
  const [pending, startTransition] = useTransition();

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label="Account menu"
        className="inline-flex h-8 items-center gap-1 rounded-full pr-1.5 transition-colors hover:bg-foreground/[.04] data-[popup-open]:bg-foreground/[.06]"
      >
        <Avatar user={user} />
        <ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="db-popover min-w-56 rounded-[12px] border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
            <div className="px-2.5 py-2">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.LinkItem
              closeOnClick
              className={menuItemClass}
              render={<Link href={homeHref} />}
            >
              <LayoutDashboard
                aria-hidden
                className="size-4"
                strokeWidth={1.75}
              />
              Dashboard
            </Menu.LinkItem>
            <Menu.LinkItem
              closeOnClick
              className={menuItemClass}
              render={<Link href={accountPathForHome(homeHref)} />}
            >
              <UserRound aria-hidden className="size-4" strokeWidth={1.75} />
              {t("nav.account")}
            </Menu.LinkItem>
            <Menu.Separator className="my-1 h-px bg-border" />
            <Menu.Item
              className={menuItemClass}
              disabled={pending}
              onClick={() => startTransition(() => signOutAction())}
            >
              <LogOut aria-hidden className="size-4" strokeWidth={1.75} />
              Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

const sheetLinkClass =
  "flex h-10 items-center gap-2.5 rounded-[10px] px-2.5 text-sm text-foreground transition-colors hover:bg-foreground/[.04]";

function MobileMenu({
  user,
  homeHref,
  area,
  clinicStaff,
  assistant = false,
  navFeatures,
  branding,
}: {
  user: HeaderUser | null | undefined;
  homeHref: string;
  area?: NavArea;
  clinicStaff: boolean;
  assistant?: boolean;
  navFeatures?: NavFeature[];
  branding?: HeaderBranding | null;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const close = () => setOpen(false);
  const icons = branding?.menuIcons ?? true;
  const sheetIcon = "size-4 shrink-0";

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Open menu"
        className="db-press inline-flex size-10 items-center justify-center rounded-[10px] text-foreground hover:bg-foreground/[.04] md:hidden"
      >
        <MenuIcon aria-hidden className="size-5" strokeWidth={1.75} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="db-modal-backdrop fixed inset-0 z-50 bg-black/30" />
        <Dialog.Popup className="db-drawer-right fixed inset-y-0 right-0 z-50 flex w-[min(20rem,88vw)] flex-col gap-4 overflow-y-auto border-l border-border bg-background p-4 shadow-xl outline-none">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-sm font-medium">Menu</Dialog.Title>
            <Dialog.Close
              aria-label="Close menu"
              className="inline-flex size-9 items-center justify-center rounded-[10px] hover:bg-foreground/[.04]"
            >
              <X aria-hidden className="size-4" />
            </Dialog.Close>
          </div>

          {user ? (
            <div className="flex items-center gap-3 rounded-[10px] bg-foreground/[.06] p-2.5">
              <Avatar user={user} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {user.email}
                </p>
              </div>
            </div>
          ) : null}

          <nav aria-label="Menu" className="flex flex-col gap-0.5">
            <Link href="/search" onClick={close} className={sheetLinkClass}>
              {icons ? <Stethoscope className={cn(sheetIcon, "text-hue-teal")} aria-hidden /> : null}
              {t("nav.findCare")}
            </Link>
            {area ? null : (
              <>
                <Link href="/questions" onClick={close} className={sheetLinkClass}>
                  {icons ? <MessageCircleHeart className={cn(sheetIcon, "text-hue-lavender")} aria-hidden /> : null}
                  {t("qa.navLabel")}
                </Link>
                <Link href="/health" onClick={close} className={sheetLinkClass}>
                  {icons ? <BookHeart className={cn(sheetIcon, "text-hue-peach")} aria-hidden /> : null}
                  {t("articles.navLabel")}
                </Link>
              </>
            )}
            {user ? (
              <>
                {area ? null : (
                  <Link
                    href={homeHref}
                    onClick={close}
                    className={sheetLinkClass}
                  >
                    Dashboard
                  </Link>
                )}
                <Link
                  href={accountPathForHome(homeHref)}
                  onClick={close}
                  className={sheetLinkClass}
                >
                  {t("nav.account")}
                </Link>
              </>
            ) : null}
            {area ? null : (
              <div className="mt-2 flex flex-col gap-0.5 border-t border-border pt-2">
                <p className="px-2.5 pb-1 pt-1 text-xs font-medium text-muted-foreground">
                  {t("nav.forProviders")}
                </p>
                <Link href="/for-doctors" onClick={close} className={sheetLinkClass}>
                  <Stethoscope aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
                  {t("home.doctor")}
                </Link>
                <Link href="/for-clinics" onClick={close} className={sheetLinkClass}>
                  <Hospital aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
                  {t("home.clinic")}
                </Link>
              </div>
            )}
          </nav>

          {area ? (
            <div className="flex flex-col gap-5 border-t border-border pt-4">
              <NavGroups
                groups={navGroupsFor(area, { clinicStaff, features: navFeatures, assistant })}
                onNavigate={close}
              />
            </div>
          ) : null}

          <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                {t("common.language")}
              </span>
              <LanguageSwitcher compact />
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Theme</span>
              <ThemeSwitcher signedIn={Boolean(user)} />
            </div>
            {user === undefined ? null : user ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(() => signOutAction())}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-border text-sm font-medium hover:bg-foreground/[.04] disabled:opacity-60"
              >
                <LogOut aria-hidden className="size-4" strokeWidth={1.75} />
                Sign out
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/register"
                  onClick={close}
                  className="inline-flex h-10 items-center justify-center rounded-[10px] bg-primary text-sm font-medium text-primary-foreground"
                >
                  {t("nav.startFree")}
                </Link>
                <Link
                  href="/login"
                  onClick={close}
                  className="inline-flex h-10 items-center justify-center rounded-[10px] border border-border text-sm font-medium"
                >
                  {t("nav.signIn")}
                </Link>
              </div>
            )}
            {branding?.playStoreUrl || branding?.appStoreUrl || branding?.androidApkUrl ? (
              <div className="flex flex-col gap-2.5 border-t border-border pt-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("home.getTheApp")}
                </p>
                <AppStoreButtons
                  playStoreUrl={branding.playStoreUrl}
                  appStoreUrl={branding.appStoreUrl}
                  androidApkUrl={branding.androidApkUrl}
                  size="sm"
                  className="[&>a]:flex-1 [&>a]:justify-center [&>a]:px-2.5"
                />
              </div>
            ) : null}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
