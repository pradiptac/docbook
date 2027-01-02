import { COLOR_THEME_INIT_SCRIPT } from "@/lib/color-themes";
import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { Figtree, Noto_Sans } from "next/font/google";
import { ImpersonationBanner } from "@/components/layout/impersonation-banner";
import { ClientErrorListener } from "@/components/layout/client-error-listener";
import { AnalyticsLoader } from "@/components/analytics/analytics-loader";
import { JsMotion } from "@/components/motion/js-motion";
import { OfflineNotice } from "@/components/layout/offline-notice";
import { RouteProgress } from "@/components/motion/route-progress";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { AskHost } from "@/components/ui/ask";
import { DocumentLang } from "@/components/i18n/document-lang";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { TEXT_INIT_SCRIPT } from "@/lib/text-size";
import { DEFAULT_LOCALE, LOCALE_COOKIE } from "@docbook/i18n";
import { getRequestLocale } from "@/lib/i18n/get-locale";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { loadSeoConfig } from "@/lib/seo-config";
import {
  DEFAULT_THEME_ID,
  THEME_COOKIE,
  THEME_INIT_SCRIPT,
  resolveThemeId,
} from "@/lib/themes";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const notoSans = Noto_Sans({
  variable: "--font-indic",
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";

export async function generateMetadata(): Promise<Metadata> {
  const [branding, seo] = await Promise.all([loadPlatformBranding(), loadSeoConfig()]);
  const name = branding.platformName || "DoctorX";
  const description =
    seo.defaultDescription ||
    branding.tagline?.trim() ||
    `Discover approved doctors and clinics across India. Book appointments with clear availability — one ${name} identity.`;
  const icons = branding.faviconUrl
    ? {
        icon: [{ url: branding.faviconUrl }],
        shortcut: [branding.faviconUrl],
        apple: [{ url: branding.faviconUrl }],
      }
    : { apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }] };
  const ogImages = branding.ogImageUrl
    ? [{ url: branding.ogImageUrl }]
    : undefined;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: name,
      template: seo.titleTemplate?.replaceAll("{site}", name) ?? `%s — ${name}`,
    },
    description,
    applicationName: name,
    keywords: seo.keywords.length ? seo.keywords : undefined,
    ...(seo.noindexSite ? { robots: { index: false, follow: false } } : {}),
    verification: {
      google: seo.verification.google ?? undefined,
      yandex: seo.verification.yandex ?? undefined,
      other: seo.verification.bing ? { "msvalidate.01": seo.verification.bing } : undefined,
    },
    icons,
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: name,
      title: name,
      description,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description,
      images: branding.ogImageUrl ? [branding.ogImageUrl] : undefined,
      site: seo.twitterHandle ?? undefined,
    },
    appleWebApp: {
      capable: true,
      title: name,
      statusBarStyle: "default",
    },
    formatDetection: {
      telephone: false,
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFFFF",
};

async function LocaleTree({ children }: { children: ReactNode }) {
  const [locale, jar] = await Promise.all([getRequestLocale(), cookies()]);
  const theme = resolveThemeId(jar.get(THEME_COOKIE)?.value);
  return (
    <LocaleProvider
      initialLocale={locale}
      persistInitial={Boolean(jar.get(LOCALE_COOKIE)?.value) || locale !== DEFAULT_LOCALE}
    >
      <ThemeProvider initialTheme={theme}>
        <DocumentLang />
        <ImpersonationBanner />
        <JsMotion />
        <ClientErrorListener />
        <OfflineNotice />
        <Suspense fallback={null}>
          <RouteProgress />
        </Suspense>
        <Suspense fallback={null}>
          <AnalyticsLoader />
        </Suspense>
        {children}
        <AskHost />
      </ThemeProvider>
    </LocaleProvider>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      data-theme={DEFAULT_THEME_ID}
      suppressHydrationWarning
      className={`${figtree.variable} ${notoSans.variable} h-full antialiased`}
    >
      <head>
        {/* The <html> shell is static (cacheComponents), so the theme cookie
            is applied pre-paint here; LocaleTree re-reads it for state. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: COLOR_THEME_INIT_SCRIPT }} />
        {/* Plan H1: text size (per device) and Simple mode, also pre-paint. */}
        <script dangerouslySetInnerHTML={{ __html: TEXT_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans overscroll-none">
        {/* Locale and theme cookies resolve in LocaleTree. This fallback is
            the prerendered shell, so it must not render {children}: a page
            that reads params, cookies, or uncached data would be pulled into
            the shell and fail the production build. */}
        <Suspense fallback={null}>
          <LocaleTree>{children}</LocaleTree>
        </Suspense>
      </body>
    </html>
  );
}
