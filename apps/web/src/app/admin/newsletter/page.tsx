import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings2 } from "lucide-react";
import { prisma } from "@docbook/database";
import { getCommunityConfig, getNewsletterOverview, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { NewsletterAdmin } from "./newsletter-admin";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/newsletter");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [overview, config] = await Promise.all([getNewsletterOverview(prisma), getCommunityConfig(prisma)]);
  return <NewsletterAdmin overview={overview} digestEnabled={config.digestEnabled} digestDay={config.digestDay} />;
}

export default function AdminNewsletterPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        className="uv-fade-up"
        eyebrow="Super Admin · Content"
        title="Newsletter"
        description="Monthly patient digest of new articles and answered questions, plus occasional product updates for doctors and clinics who opted in. Every email has one-click unsubscribe."
        actions={
          <Link href="/admin/settings?section=community" className="uv-btn-secondary h-9 text-sm">
            <Settings2 className="size-4" aria-hidden />
            Settings
          </Link>
        }
      />
      <Suspense fallback={<div className="db-shimmer h-60 rounded-2xl" aria-hidden />}>
        <Content />
      </Suspense>
    </div>
  );
}
