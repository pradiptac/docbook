import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { Fraunces, Geist_Mono, Manrope, Noto_Sans } from "next/font/google";
import { JsMotion } from "@/components/motion/js-motion";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { DocumentLang } from "@/components/i18n/document-lang";
import { getRequestLocale } from "@/lib/i18n/get-locale";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
  themeColor: "#e8f3f0",
};

async function LocaleTree({ children }: { children: ReactNode }) {
  const locale = await getRequestLocale();
  return (
    <LocaleProvider initialLocale={locale}>
      <DocumentLang />
      <JsMotion />
      {children}
    </LocaleProvider>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      suppressHydrationWarning
      className={`${fraunces.variable} ${manrope.variable} ${geistMono.variable} ${notoSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans overscroll-none">
        {/* Page content stays visible in English while the locale cookie
            resolves. This fallback is the static shell, so children must not
            read cookies, headers, or uncached IO except inside their own
            Suspense boundary. */}
        <Suspense
          fallback={
            <LocaleProvider initialLocale="en">
              <JsMotion />
              {children}
            </LocaleProvider>
          }
        >
          <LocaleTree>{children}</LocaleTree>
        </Suspense>
      </body>
    </html>
  );
}
