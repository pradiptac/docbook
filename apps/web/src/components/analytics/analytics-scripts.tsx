"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { trackPageView } from "@/lib/track";

type Props = {
  ga4MeasurementId: string | null;
  metaPixelId: string | null;
  /** Count page views for Admin → Analytics (no cookies, no third party). */
  firstParty: boolean;
  /** Portal routes that sit next to public profile slugs (/doctor/settings vs /doctor/dr-x). */
  portalSiblings: Record<string, readonly string[]>;
};

type Win = Window & {
  gtag?: (...args: unknown[]) => void;
  fbq?: ((...args: unknown[]) => void) & { disablePushState?: boolean };
};

const PRIVATE_PREFIXES = [
  "/admin", "/patient", "/cms-builder", "/cms-preview", "/embed", "/notifications",
  "/pay", "/video", "/lobby", "/login", "/register", "/forbidden", "/book/confirmed", "/coordinator", "/partner", "/invite",
];

/**
 * Only public marketing and directory pages are measured. Portals and patient
 * pages are never sent to Google or Meta: their addresses can reveal health
 * details (a lab order, a consult, a prescription).
 */
export function isTrackedPath(pathname: string, portalSiblings: Props["portalSiblings"]): boolean {
  if (PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false;
  const [, first, second] = pathname.split("/");
  if (first === "doctor" || first === "clinic") {
    if (!second) return false; // portal dashboard
    if (portalSiblings[first]?.includes(second)) return false;
  }
  return true;
}

/**
 * Google Analytics 4 and Meta Pixel, configured in Admin → Settings →
 * Analytics. Automatic page views are off; this component sends one page view
 * per public route instead, so private pages are never reported.
 */
export function AnalyticsScripts({ ga4MeasurementId, metaPixelId, firstParty, portalSiblings }: Props) {
  const pathname = usePathname() ?? "/";
  const tracked = isTrackedPath(pathname, portalSiblings);

  useEffect(() => {
    // Events (trackEvent) are only sent from public pages, and only when counting is on.
    (window as Window & { __docbookTrack?: boolean }).__docbookTrack = firstParty && tracked;
    if (firstParty && tracked) trackPageView(pathname);
  }, [pathname, tracked, firstParty]);

  useEffect(() => {
    if (!tracked) return;
    if (!ga4MeasurementId && !metaPixelId) return;
    const w = window as Win;
    // Scripts load after hydration; retry briefly until the queues exist.
    let tries = 0;
    const send = () => {
      const ready = (!ga4MeasurementId || w.gtag) && (!metaPixelId || w.fbq);
      if (!ready && tries++ < 20) {
        timer = window.setTimeout(send, 250);
        return;
      }
      if (ga4MeasurementId && w.gtag) {
        w.gtag("event", "page_view", { page_path: pathname, page_location: window.location.href, page_title: document.title });
      }
      if (metaPixelId && w.fbq) w.fbq("track", "PageView");
    };
    let timer = window.setTimeout(send, 0);
    return () => window.clearTimeout(timer);
  }, [pathname, tracked, ga4MeasurementId, metaPixelId]);

  // Nothing loads until a visitor reaches a public page.
  if (!tracked) return null;

  return (
    <>
      {ga4MeasurementId ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`} strategy="afterInteractive" />
          <Script id="docbook-ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(ga4MeasurementId)},{send_page_view:false});`}
          </Script>
        </>
      ) : null}
      {metaPixelId ? (
        <Script id="docbook-meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq.disablePushState=true;fbq('init',${JSON.stringify(metaPixelId)});`}
        </Script>
      ) : null}
    </>
  );
}
