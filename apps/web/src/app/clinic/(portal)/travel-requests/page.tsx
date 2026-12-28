import { Suspense } from "react";
import type { Metadata } from "next";
import { ProviderRequestsPage } from "@/components/tourism/provider-page";
import { requireTourismUser } from "@/lib/tourism-page";

export const metadata: Metadata = { title: "Travel care requests" };

async function Content() {
  const ctx = await requireTourismUser("/clinic/travel-requests");
  return <ProviderRequestsPage ctx={ctx} area="clinic" />;
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}>
      <Content />
    </Suspense>
  );
}
