import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PublicPage } from "@/components/discovery/public-page";
import { NewsletterTokenAction } from "@/components/newsletter/token-action";
import { loadPlatformBranding } from "@/lib/platform-branding";

export const metadata: Metadata = {
  title: "Confirm your subscription",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type SP = Promise<{ token?: string | string[] }>;

async function Content({ searchParams }: { searchParams: SP }) {
  await connection();
  const sp = await searchParams;
  const token = (Array.isArray(sp.token) ? sp.token[0] : sp.token) ?? "";
  const branding = await loadPlatformBranding();
  return <NewsletterTokenAction kind="confirm" token={token.slice(0, 400)} brand={branding.platformName} />;
}

export default function NewsletterConfirmPage({ searchParams }: { searchParams: SP }) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="db-shimmer mx-auto my-16 h-72 w-full max-w-md rounded-3xl" aria-hidden />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}
