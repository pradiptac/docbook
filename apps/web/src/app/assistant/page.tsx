import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { AssistantChat } from "./assistant-chat";

export const metadata: Metadata = { title: "Care assistant", robots: { index: false, follow: true } };

async function Content() {
  const branding = await loadPlatformBranding();
  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">{branding.platformName}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Booking assistant
        </h1>
        <p className="max-w-xl text-muted-foreground">
          Describe the care you need in plain language. We match speciality and
          city to approved doctors — no external LLM required.
        </p>
      </div>
      <AssistantChat />
      <Link href="/search" className="uv-btn-ghost h-10 w-fit">
        Browse search instead
      </Link>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
