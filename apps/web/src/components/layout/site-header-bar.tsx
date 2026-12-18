"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  SunMoon,
  UserRound,
  X,
} from "lucide-react";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useT } from "@/components/i18n/locale-provider";
import { signOutAction } from "@/app/patient/actions";
import { cn } from "@/lib/utils";
import { NavGroups } from "./side-nav";
import { navGroupsFor, type NavArea } from "./nav-config";

export type HeaderUser = {
  name: string;
  email: string;
  image: string | null;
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
}: {
  user: HeaderUser | null | undefined;
  homeHref: string;
  variant?: "marketing" | "app";
  area?: NavArea;
  clinicStaff?: boolean;
}) {
  const t = useT();
  const brandHref = user && variant === "app" ? homeHref : "/";

  return (
    <header className="uv-chrome-in sticky top-0 z-40 h-12 border-b border-border/70 bg-white/80 backdrop-blur-md dark:bg-background/80">
      <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link href={brandHref} className="uv-brand-mark text-base">
          <span className="uv-brand-dot" aria-hidden />
          {t("common.brand")}
        </Link>

        <nav
          aria-label="Site"
          className="hidden items-center gap-1.5 text-sm md:flex"
        >
          <Link
            href="/search"
            className="inline-flex h-8 items-center rounded-[10px] px-2.5 text-muted-foreground transition-colors hover:bg-black/[.04] hover:text-foreground dark:hover:bg-white/5"
          >
            {t("nav.findCare")}
          </Link>
          <LanguageSwitcher compact />
          <ThemeSwitcherSlot />
          {user === undefined ? (
            <span aria-hidden className="size-8 rounded-full bg-muted" />
          ) : user ? (
            <AccountMenu user={user} homeHref={homeHref} />
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-8 items-center rounded-[10px] px-2.5 text-muted-foreground transition-colors hover:bg-black/[.04] hover:text-foreground dark:hover:bg-white/5"
              >
                {t("nav.signIn")}
              </Link>
              <Link
                href="/register"
                className="inline-flex h-8 items-center rounded-[10px] bg-primary px-3 text-sm font-medium text-primary-foreground transition-[filter] hover:brightness-110"
              >
                {t("nav.startFree")}
              </Link>
            </>
          )}
        </nav>

        <MobileMenu
          user={user}
          homeHref={homeHref}
          area={area}
          clinicStaff={clinicStaff}
        />
      </div>
    </header>
  );
}

/*
 * TODO(astryx-tokens): replace this placeholder with
 * `import { ThemeSwitcher } from "@/components/theme/theme-switcher"` once the
 * design-tokens PR lands that module.
 */
function ThemeSwitcherSlot() {
  return (
    <button
      type="button"
      disabled
      aria-label="Theme (coming soon)"
      title="Theme (coming soon)"
      className="inline-flex size-8 items-center justify-center rounded-[10px] text-muted-foreground disabled:opacity-60"
    >
      <SunMoon aria-hidden className="size-4" strokeWidth={1.75} />
    </button>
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
        "inline-flex size-8 items-center justify-center overflow-hidden rounded-full bg-primary text-xs font-semibold text-primary-foreground",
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

const menuItemClass =
  "flex h-8 cursor-default items-center gap-2.5 rounded-[8px] px-2.5 text-sm text-foreground outline-none select-none data-[highlighted]:bg-black/[.06] dark:data-[highlighted]:bg-white/10";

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
        className="inline-flex h-8 items-center gap-1 rounded-full pr-1.5 transition-colors hover:bg-black/[.04] data-[popup-open]:bg-black/[.06] dark:hover:bg-white/5"
      >
        <Avatar user={user} />
        <ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="min-w-56 rounded-[12px] border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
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
              render={<Link href="/patient/account" />}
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
  "flex h-10 items-center gap-2.5 rounded-[10px] px-2.5 text-sm text-foreground transition-colors hover:bg-black/[.04] dark:hover:bg-white/5";

function MobileMenu({
  user,
  homeHref,
  area,
  clinicStaff,
}: {
  user: HeaderUser | null | undefined;
  homeHref: string;
  area?: NavArea;
  clinicStaff: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Open menu"
        className="inline-flex size-10 items-center justify-center rounded-[10px] text-foreground transition-colors hover:bg-black/[.04] md:hidden"
      >
        <MenuIcon aria-hidden className="size-5" strokeWidth={1.75} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/30 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,88vw)] flex-col gap-4 overflow-y-auto border-l border-border bg-background p-4 shadow-xl outline-none transition-transform data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-sm font-medium">Menu</Dialog.Title>
            <Dialog.Close
              aria-label="Close menu"
              className="inline-flex size-9 items-center justify-center rounded-[10px] hover:bg-black/[.04]"
            >
              <X aria-hidden className="size-4" />
            </Dialog.Close>
          </div>

          {user ? (
            <div className="flex items-center gap-3 rounded-[10px] bg-black/[.03] p-2.5 dark:bg-white/5">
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
              {t("nav.findCare")}
            </Link>
            {user ? (
              <>
                <Link
                  href={homeHref}
                  onClick={close}
                  className={sheetLinkClass}
                >
                  Dashboard
                </Link>
                <Link
                  href="/patient/account"
                  onClick={close}
                  className={sheetLinkClass}
                >
                  {t("nav.account")}
                </Link>
              </>
            ) : null}
          </nav>

          {area ? (
            <div className="flex flex-col gap-5 border-t border-border pt-4">
              <NavGroups
                groups={navGroupsFor(area, { clinicStaff })}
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
            {user === undefined ? null : user ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(() => signOutAction())}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-border text-sm font-medium hover:bg-black/[.04] disabled:opacity-60"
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
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
