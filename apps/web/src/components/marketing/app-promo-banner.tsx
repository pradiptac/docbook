"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { HeartPulse, X } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import { AppStoreButtons } from "./store-buttons";

const STORAGE_KEY = "db_app_promo_v1";
const DELAY_MS = 10_000;

type Platform = "android" | "ios" | "other";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "android";
  // iPadOS reports itself as a Mac with touch.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "other";
}

function seenBefore(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    return true; // storage blocked: don't nag on every page
  }
}

function remember(action: "closed" | "store") {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ action, at: new Date().toISOString() }));
  } catch {
    /* ignore */
  }
}

/**
 * Shown once to a new visitor, 10 seconds in: a small floating card offering
 * the mobile app. Closing it (or opening a store) means it never comes back.
 */
export function AppPromoBanner({
  playStoreUrl,
  appStoreUrl,
  androidApkUrl,
  platformName,
  logoUrl,
}: {
  playStoreUrl?: string | null;
  appStoreUrl?: string | null;
  androidApkUrl?: string | null;
  platformName: string;
  logoUrl?: string | null;
}) {
  const t = useT();
  const [platform, setPlatform] = useState<Platform>("other");
  const [state, setState] = useState<"hidden" | "shown" | "leaving">("hidden");

  useEffect(() => {
    if (!playStoreUrl && !appStoreUrl && !androidApkUrl) return;
    if (seenBefore()) return;
    if (window.matchMedia?.("(display-mode: standalone)").matches) return;
    const timer = window.setTimeout(() => {
      if (seenBefore()) return;
      setPlatform(detectPlatform());
      setState("shown");
    }, DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [playStoreUrl, appStoreUrl, androidApkUrl]);

  if (state === "hidden") return null;

  // On a phone, offer only that phone's store when we have it.
  const play = platform === "ios" && appStoreUrl ? null : playStoreUrl;
  const apple = platform === "android" && (playStoreUrl || androidApkUrl) ? null : appStoreUrl;
  // The APK is offered only off iPhone/iPad, where it can't install.
  const apk = platform === "ios" ? null : androidApkUrl;
  if (!play && !apple && !apk) return null;

  const dismiss = (action: "closed" | "store") => {
    remember(action);
    if (action === "store") return; // keep it on screen while the store opens in a new tab
    setState("leaving");
    window.setTimeout(() => setState("hidden"), 220);
  };

  // Portal to <body>: the sticky header's backdrop blur would otherwise
  // become the containing block for this fixed card.
  return createPortal(
    <aside
      aria-label={t("home.appPromoTitle", { brand: platformName })}
      className={cn(
        "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-[26rem] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:mx-0",
        state === "leaving"
          ? "translate-y-3 opacity-0 transition-[opacity,transform] duration-200 ease-in"
          : "db-app-promo-in",
      )}
    >
      <div className="relative overflow-hidden rounded-[22px] bg-white/95 p-4 pr-7 shadow-[0_24px_60px_-20px_rgb(15_42_40/0.45)] ring-1 ring-black/[.06] backdrop-blur-md sm:p-5 sm:pr-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-40 rounded-full bg-[radial-gradient(closest-side,rgb(158_230_211/0.55),transparent)]" />
        <button
          type="button"
          onClick={() => dismiss("closed")}
          aria-label={t("home.appPromoClose")}
          className="absolute right-1.5 top-1.5 inline-flex size-6 items-center justify-center rounded-full bg-transparent text-neutral-400 transition-colors hover:bg-black/5 hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-[#0f766e]"
        >
          <X aria-hidden className="size-3" strokeWidth={2.25} />
        </button>
        <div className="relative flex items-start gap-3.5">
          <span className="inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[linear-gradient(140deg,#14b8a6,#0f766e_60%,#1b4f73)] text-white shadow-[0_8px_18px_-8px_rgb(15_118_110/0.8)]">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="size-9 object-contain" />
            ) : (
              <HeartPulse aria-hidden className="size-6" />
            )}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#10302d]">
              {t("home.appPromoTitle", { brand: platformName })}
            </p>
            <p className="text-[13px] leading-snug text-neutral-600">{t("home.appPromoBody")}</p>
          </div>
        </div>
        <AppStoreButtons
          playStoreUrl={play}
          appStoreUrl={apple}
          androidApkUrl={apk}
          size="sm"
          className="relative mt-3.5"
          onClick={() => dismiss("store")}
        />
      </div>
    </aside>,
    document.body,
  );
}
