import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { Figtree, Noto_Sans } from "next/font/google";
import { JsMotion } from "@/components/motion/js-motion";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { DocumentLang } from "@/components/i18n/document-lang";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { getRequestLocale } from "@/lib/i18n/get-locale";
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

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Docbook",
    template: "%s — Docbook",
  },
  description:
    "Discover approved doctors and clinics across India. Book appointments with clear availability — one Docbook identity.",
  applicationName: "Docbook",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Docbook",
    title: "Docbook",
    description:
      "Discover approved doctors and clinics across India. Book appointments with clear availability.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Docbook",
    description:
      "Discover approved doctors and clinics across India. Book appointments with clear availability.",
  },
  appleWebApp: {
    capable: true,
    title: "Docbook",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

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
    <LocaleProvider initialLocale={locale}>
      <ThemeProvider initialTheme={theme}>
        <DocumentLang />
        <JsMotion />
        {children}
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
      </head>
      <body className="flex min-h-full flex-col font-sans overscroll-none">
        {/* Page content stays visible in English while the locale cookie
            resolves. This fallback is the static shell, so children must not
            read cookies, headers, or uncached IO except inside their own
            Suspense boundary. */}
        <Suspense
          fallback={
            <LocaleProvider initialLocale="en">
              <ThemeProvider>
                <JsMotion />
                {children}
              </ThemeProvider>
            </LocaleProvider>
          }
        >
          <LocaleTree>{children}</LocaleTree>
        </Suspense>
      </body>
    </html>
  );
}
