import type { ReactNode } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { SiteFooterServer } from "@/components/marketing/site-footer-server";

/** Public marketing-style page: site header, wide content column, footer. */
export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-canvas">
      <PageShell width="xl" chrome="marketing">
        {children}
      </PageShell>
      <SiteFooterServer />
    </div>
  );
}
