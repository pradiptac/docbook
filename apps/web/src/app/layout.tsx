import type { Metadata, Viewport } from "next";
import { Fraunces, Geist_Mono, Manrope } from "next/font/google";
import { JsMotion } from "@/components/motion/js-motion";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${manrope.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans overscroll-none">
        <JsMotion />
        {children}
      </body>
    </html>
  );
}
