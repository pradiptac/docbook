import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Coffee } from "lucide-react";
import { prisma } from "@docbook/database";
import { getTourismConfig, hasAnyRole } from "@docbook/business-logic";
import { EmptyState } from "@/components/ui/empty-state";
import { getTranslator } from "@/lib/i18n/server-t";
import { getCurrentUserContext } from "@/lib/session";

export const metadata: Metadata = { title: "Coordinator" };

/** Home of a coordinator without another role: the desk, or a calm page while it is switched off. */
async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/coordinator");
  if (!hasAnyRole(ctx.roles, ["TOURISM_COORDINATOR", "SUPER_ADMIN"])) notFound();
  if ((await getTourismConfig(prisma)).enabled) redirect("/coordinator/tourism");
  const { t } = await getTranslator();
  return (
    <EmptyState
      art={false}
      icon={<Coffee aria-hidden />}
      title={t("tourism.deskOffTitle")}
      description={t("tourism.deskOffBody")}
      action={
        <Link href="/coordinator/account" className="uv-btn-secondary h-9 px-4 text-sm max-md:min-h-11">
          {t("engage.menuAccount")}
        </Link>
      }
    />
  );
}

export default function CoordinatorHomePage() {
  return (
    <Suspense fallback={<div className="h-24 animate-pulse rounded-2xl bg-muted" />}>
      <Content />
    </Suspense>
  );
}
