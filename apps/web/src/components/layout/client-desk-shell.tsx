"use client";

import { useEffect, useState, type ReactNode } from "react";
import { homePathForRoles } from "@/lib/role-home";
import {
  SiteHeaderBar,
  type HeaderBranding,
  type HeaderUser,
} from "./site-header-bar";

type ClientSession = { user: HeaderUser | null; homeHref: string };

/**
 * Client-safe desk chrome for `"use client"` pages.
 * Do not import server PageShell here; the session is resolved via `/api/v1/me`.
 */
export function ClientDeskShell({
  children,
  width = "md",
}: {
  children: ReactNode;
  width?: "sm" | "md" | "lg" | "xl";
}) {
  const [session, setSession] = useState<ClientSession | undefined>();
  const [branding, setBranding] = useState<HeaderBranding | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/me", { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return { user: null, homeHref: "/patient" };
        const me = (await res.json()) as {
          user: HeaderUser;
          roles: string[];
        };
        return {
          user: {
            name: me.user.name,
            email: me.user.email,
            image: me.user.image,
          },
          homeHref: homePathForRoles(me.roles),
        };
      })
      .catch(() => ({ user: null, homeHref: "/patient" }))
      .then((next) => {
        if (!cancelled) setSession(next);
      });
    fetch("/api/v1/branding", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        const body = (await res.json()) as HeaderBranding;
        return {
          platformName: body.platformName,
          logoUrl: body.logoUrl ?? null,
          logoDarkUrl: body.logoDarkUrl ?? null,
        };
      })
      .catch(() => null)
      .then((next) => {
        if (!cancelled) setBranding(next);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const max =
    width === "sm"
      ? "max-w-md"
      : width === "xl"
        ? "max-w-6xl"
        : width === "lg"
          ? "max-w-3xl"
          : "max-w-2xl";

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeaderBar
        user={session?.user}
        homeHref={session?.homeHref ?? "/patient"}
        branding={branding}
      />
      <main
        className={`uv-page mx-auto flex w-full ${max} flex-1 flex-col gap-5 px-4 py-5 sm:gap-6 sm:px-6 sm:py-10 md:py-12`}
      >
        {children}
      </main>
    </div>
  );
}
